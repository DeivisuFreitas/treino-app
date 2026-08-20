export async function getTab(tab) {
  const r = await fetch(`/api/sheets?tab=${encodeURIComponent(tab)}`)
  if (!r.ok) throw new Error(`Erro ao ler ${tab}`)
  return r.json()
}

export async function appendRow(tab, row) {
  const r = await fetch('/api/sheets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tab, action: 'append', row }),
  })
  if (!r.ok) throw new Error(`Erro ao adicionar em ${tab}`)
  return r.json()
}

export async function updateRow(tab, id, row) {
  const r = await fetch('/api/sheets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tab, action: 'update', id, row }),
  })
  if (!r.ok) throw new Error(`Erro ao atualizar em ${tab}`)
  return r.json()
}
