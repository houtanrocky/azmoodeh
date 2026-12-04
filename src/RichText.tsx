import ReactMarkdown from 'react-markdown'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import type { Root, RootContent } from 'mdast'
import type { Plugin } from 'unified'

const normalizeWrappedMath: Plugin<[], Root> = function () {
  return (tree, file) => {
    let source = String(file)
    const literalRanges: { start: number; end: number }[] = []

    function collectLiteralRanges(node: Root | RootContent) {
      if (['code', 'inlineCode', 'math', 'inlineMath', 'html', 'definition', 'link', 'image'].includes(node.type)) {
        const start = node.position?.start.offset
        const end = node.position?.end.offset
        if (start !== undefined && end !== undefined) literalRanges.push({ start, end })
      } else if ('children' in node) {
        node.children.forEach(collectLiteralRanges)
      }
    }

    collectLiteralRanges(tree)
    // Markdown treats backslash parentheses as punctuation escapes. Convert math before rendering.
    const normalized = source.replace(/(?<!\\)((?:\\\\)*)\\\(([^\r\n]*?)(?<!\\)\\\)/g,
      (match: string, escapes: string, formula: string, offset: number) => {
        const start = offset + escapes.length
        const end = offset + match.length
        if (!formula.trim() || literalRanges.some(range => start < range.end && end > range.start)) return match
        const longestDollarRun = Math.max(0, ...(formula.match(/\$+/g) ?? []).map(run => run.length))
        const delimiter = '$'.repeat(longestDollarRun + 1)
        return `${escapes}${delimiter} ${formula.trim()} ${delimiter}`
      })
    if (normalized !== source) {
      source = normalized
      tree = this.parse(source) as Root
    }

    let repaired: boolean

    do {
      repaired = false
      for (const node of tree.children) {
        if (node.type !== 'math' || !node.meta) continue
        const start = node.position?.start.offset
        if (start === undefined) continue

        // An opening fence with TeX on the same line is parsed as metadata.
        // Look for its attached closing fence before a blank line or another fence.
        const block = source.slice(start, node.position?.end.offset)
        const match = /^\$\$([^\r\n$]+(?:\r?\n(?=[ \t]*[^ \t\r\n$])[^\r\n$]+)+)\$\$[ \t]*(?=\r?\n|$)/.exec(block)
        if (!match) continue

        source = `${source.slice(0, start)}$$\n${match[1]}\n$$${source.slice(start + match[0].length)}`
        tree = this.parse(source) as Root
        repaired = true
        break
      }
    } while (repaired)

    return tree
  }
}

export default function RichText({ text, className = '' }: { text: string; className?: string }) {
  return <div dir="auto" className={`rich-text ${className}`}><ReactMarkdown remarkPlugins={[remarkMath, normalizeWrappedMath]} rehypePlugins={[rehypeKatex]}>{text}</ReactMarkdown></div>
}
