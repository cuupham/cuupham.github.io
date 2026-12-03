// Story-body only. Offsets always refer to the original string; never parse HTML.
const COMMON_STARTS = new Set(('Ở Vào Chiều Mai Không Chỉ Cậu Đến Từ Dưới Sáng Trưa Tối Hôm Ngày Đêm Khi Nếu Nhưng Và Hay Hoặc Vì Bởi Nên Rồi Vậy Thì Là Có Chưa Đã Đang Sẽ Vẫn Cũng Còn Một Hai Ba Bốn Năm Sáu Bảy Tám Chín Mười Những Các Mỗi Mọi Người Ông Bà Anh Chị Em Con Cháu Cha Mẹ Thầy Cô Hắn Nó Họ Tôi Ta Chúng Mình Ai Gì Đây Đó Kia Này Nước Nhà Trên Trong Ngoài Sau Trước Bên Qua Lúc Vừa Bỗng Tiếng Cánh Cuối Đầu Giữa Cả Cái Chiếc Mảnh Đừng Hãy Xin Dạ Vâng Ừ Ồ À Sao Nào Bao Mấy Thế Thật Chính Theo Với Dù Để Mà Tuy Tại Bằng Cho Về Nghe Nhìn Thấy Nói Hỏi Trả Bảo Cứ Cần Phải Muốn Được Bị Mất Hết Lại Kể Từng Chợt Tất Mọi').split(' '));
const key = text => text.normalize('NFC');
const capital = word => /^\p{Lu}[\p{L}\p{M}\p{N}’'\-]*$/u.test(word);

export function tokenize(text) {
  let previousEnd = 0;
  return [...text.matchAll(/[\p{L}\p{M}\p{N}]+(?:[-’'][\p{L}\p{M}\p{N}]+)*/gu)].map(match => {
    const gap = text.slice(previousEnd, match.index);
    const token = { text: match[0], key: key(match[0]), start: match.index, end: match.index + match[0].length,
      sentenceStart: previousEnd === 0 || /[.!?…:\n“«"\u2014\u2013]/u.test(gap) };
    previousEnd = token.end;
    return token;
  });
}

// Collect only unambiguous mid-sentence capitalization. Sentence/quote starts
// need a canonical name or evidence elsewhere; ordinary Vietnamese starts do not train the lexicon.
export function inferNames(paragraphs) {
  const names = new Set();
  for (const text of paragraphs) {
    const tokens = tokenize(text);
    for (let i = 0; i < tokens.length; i++) {
      const first = tokens[i];
      if (!capital(first.key) || COMMON_STARTS.has(first.key)) continue;
      let end = i;
      while (end + 1 < tokens.length && /^\s+$/u.test(text.slice(tokens[end].end, tokens[end + 1].start))
        && capital(tokens[end + 1].key) && !COMMON_STARTS.has(tokens[end + 1].key)) end++;
      if (!first.sentenceStart) {
        names.add(tokens.slice(i, end + 1).map(t => t.key).join(' '));
      }
      i = end;
    }
  }
  return [...names];
}

// Canonical character names include their given-name suffixes (Vũ Nghiêm → Nghiêm).
// Preserve whole canonical names, including titles; exclude non-character narrator labels.
export function namesFromInfo(info) {
  const names = [];
  for (const person of info?.nhanVat ?? []) {
    if (!person.ten || /^(?:Người kể|Người làng|Cộng đồng)$/u.test(person.ten)) continue;
    const words = person.ten.trim().split(/\s+/u);
    names.push(words.join(' '));
    for (let i = 1; i < words.length; i++) {
      if (!COMMON_STARTS.has(words[i])) names.push(words.slice(i).join(' '));
    }
  }
  return names;
}

export function createNameHighlighter(paragraphs, knownNames = []) {
  const candidates = new Map();
  for (const name of new Set([...knownNames, ...inferNames(paragraphs)])) {
    const words = tokenize(name).map(t => t.key);
    if (!words.length) continue;
    const list = candidates.get(words[0]) ?? [];
    list.push(words);
    candidates.set(words[0], list);
  }
  for (const list of candidates.values()) list.sort((a, b) => b.length - a.length);
  return text => {
    const tokens = tokenize(text);
    const spans = [];
    for (let i = 0; i < tokens.length; i++) {
      const match = candidates.get(tokens[i].key)?.find(words => words.every((word, j) =>
        tokens[i + j]?.key === word && (j === 0 || /^\s+$/u.test(text.slice(tokens[i + j - 1].end, tokens[i + j].start)))));
      if (!match) continue;
      const end = i + match.length - 1;
      spans.push({ start: tokens[i].start, end: tokens[end].end });
      i = end;
    }
    return spans;
  };
}

export function appendHighlightedText(element, text, spans) {
  const doc = element.ownerDocument;
  let offset = 0;
  for (const span of spans) {
    element.append(doc.createTextNode(text.slice(offset, span.start)));
    const strong = doc.createElement('strong');
    strong.textContent = text.slice(span.start, span.end);
    element.append(strong);
    offset = span.end;
  }
  element.append(doc.createTextNode(text.slice(offset)));
}
