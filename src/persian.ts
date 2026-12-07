export function asciiDigits(value: string) {
  return value.replace(/[۰-۹٠-٩]/g, digit => {
    const code = digit.charCodeAt(0)
    return String(code - (code >= 0x06f0 ? 0x06f0 : 0x0660))
  })
}

export function searchableText(value: string) {
  return asciiDigits(value.normalize('NFKC'))
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u064B-\u065F\u0670ـ]/g, '')
    .replace(/[\s\u200C\u200D]+/g, '')
    .toLowerCase()
}
