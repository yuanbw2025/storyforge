// Match the account center. Never substitute an address or restrict unknown domains.
const typos = new Map(Object.entries({
  'qq.ocm': 'qq.com',
  'qq.comn': 'qq.com',
  'qq.con': 'qq.com',
  'qq.cmo': 'qq.com',
  'qq.comm': 'qq.com',
  'qq.coom': 'qq.com',
  '163.ocm': '163.com',
  '163.con': '163.com',
  '163.comn': '163.com',
  '126.ocm': '126.com',
  '126.con': '126.com',
  'foxmail.con': 'foxmail.com',
  'oulook.com': 'outlook.com',
  'outlok.com': 'outlook.com',
  'outloook.com': 'outlook.com',
  'outllook.com': 'outlook.com',
  'outlook.ocm': 'outlook.com',
  'outlook.con': 'outlook.com',
  'hotmail.con': 'hotmail.com',
  'hotmial.com': 'hotmail.com',
  'gamil.com': 'gmail.com',
  'gmial.com': 'gmail.com',
  'gmaill.com': 'gmail.com',
  'gmail.con': 'gmail.com',
  'gmail.ocm': 'gmail.com',
  'gmail.comn': 'gmail.com',
  'gmail.cmo': 'gmail.com',
  'icloud.con': 'icloud.com',
  'yahoo.con': 'yahoo.com'
}))
const format = /^(?:[A-Za-z0-9_'+-]+\.)*[A-Za-z0-9_'+-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$/

export function loginEmailIssue(input: string) {
  const email = input.trim()
  if (email.length > 254 || !format.test(email)) return { key: 'invalidEmail' as const }
  const domain = typos.get(email.slice(email.indexOf('@') + 1).toLowerCase())
  if (domain) return { key: 'domainTypo' as const, domain }
}
