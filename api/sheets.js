import { JWT } from 'google-auth-library'

const SHEET_ID = process.env.SHEET_ID
const CLIENT_EMAIL = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL
const PRIVATE_KEY = (process.env.GOOGLE_PRIVATE_KEY || '').replace(/\\n/g, '\n')

async function getAccessToken() {
  const client = new JWT({
    email: CLIENT_EMAIL,
    key: PRIVATE_KEY,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  })
  const { token } = await client.getAccessToken()
  return token
}

// Converte linhas [ [h1,h2,...], [v1,v2,...], ... ] em objetos { h1: v1, h2: v2 }
function rowsToObjects(rows) {
  if (!rows || rows.length === 0) return []
  const [header, ...body] = rows
  return body
    .filter((r) => r.some((c) => c !== '' && c !== undefined))
    .map((r) => {
      const obj = {}
      header.forEach((key, i) => { obj[key] = r[i] ?? '' })
      return obj
    })
}

function objectToRow(header, obj) {
  return header.map((key) => (obj[key] !== undefined ? obj[key] : ''))
}

export default async function handler(req, res) {
  try {
    if (!SHEET_ID || !CLIENT_EMAIL || !PRIVATE_KEY) {
      return res.status(500).json({ error: 'Variáveis de ambiente do Sheets não configuradas' })
    }
    const token = await getAccessToken()
    const base = `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}`
    const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }

    if (req.method === 'GET') {
      const tab = req.query.tab
      if (!tab) return res.status(400).json({ error: 'Parâmetro "tab" é obrigatório' })
      const r = await fetch(`${base}/values/${encodeURIComponent(tab)}`, { headers })
      const data = await r.json()
      if (!r.ok) return res.status(r.status).json(data)
      return res.status(200).json(rowsToObjects(data.values || []))
    }

    if (req.method === 'POST') {
      const { tab, action, row, id } = req.body
      if (!tab || !action) return res.status(400).json({ error: 'tab e action são obrigatórios' })

      // Busca o cabeçalho atual da aba
      const headerRes = await fetch(`${base}/values/${encodeURIComponent(tab)}!1:1`, { headers })
      const headerData = await headerRes.json()
      const header = (headerData.values && headerData.values[0]) || []

      if (action === 'append') {
        const newRow = { ...row, id: row.id || Date.now().toString() }
        const values = [objectToRow(header, newRow)]
        const r = await fetch(
          `${base}/values/${encodeURIComponent(tab)}:append?valueInputOption=USER_ENTERED`,
          { method: 'POST', headers, body: JSON.stringify({ values }) }
        )
        const data = await r.json()
        if (!r.ok) return res.status(r.status).json(data)
        return res.status(200).json({ ok: true, row: newRow })
      }

      if (action === 'update') {
        // Lê todas as linhas para achar o índice pelo id
        const allRes = await fetch(`${base}/values/${encodeURIComponent(tab)}`, { headers })
        const allData = await allRes.json()
        const values = allData.values || []
        const idCol = header.indexOf('id')
        const rowIndex = values.findIndex((r, i) => i > 0 && r[idCol] === id)
        if (rowIndex === -1) return res.status(404).json({ error: 'Registro não encontrado' })
        const merged = { ...values[rowIndex].reduce((o, v, i) => ({ ...o, [header[i]]: v }), {}), ...row }
        const newRowValues = objectToRow(header, merged)
        const range = `${tab}!A${rowIndex + 1}:${String.fromCharCode(65 + header.length - 1)}${rowIndex + 1}`
        const r = await fetch(`${base}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`, {
          method: 'PUT', headers, body: JSON.stringify({ values: [newRowValues] })
        })
        const data = await r.json()
        if (!r.ok) return res.status(r.status).json(data)
        return res.status(200).json({ ok: true })
      }

      return res.status(400).json({ error: 'action inválida' })
    }

    return res.status(405).json({ error: 'Método não suportado' })
  } catch (err) {
    return res.status(500).json({ error: err.message })
  }
}
