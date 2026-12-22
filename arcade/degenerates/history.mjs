const columns = ['Session date', 'Minutes', 'Spins', 'Pocket Aces', 'Hold & Spin', 'Nested']

export function mountHistory(element, history) {
  let sort = 0, direction = -1
  function renderHistory() {
    const ordered = [...history].sort((a,b) => direction * (sort ? a[sort] - b[sort] : a[0].localeCompare(b[0])))
    element.innerHTML = `<label for="history-sort">Sort sessions by</label>
      <select id="history-sort">${columns.map((name,index) => `<option value="${index}" ${index===sort?'selected':''}>${name}</option>`).join('')}</select>
      <button id="history-direction" type="button">${direction < 0 ? 'Descending' : 'Ascending'}</button>
      ${ordered.length ? ordered.map(row => `<article><h3>${row[0]}</h3><dl>${row.slice(1).map((n,i) => `<div><dt>${columns[i+1]}</dt><dd>${n}</dd></div>`).join('')}</dl></article>`).join('') : '<p>No completed personal sessions.</p>'}`
    element.querySelector("#history-sort").addEventListener('change', event => { sort = Number(event.target.value); renderHistory(); element.querySelector("#history-sort").focus() })
    element.querySelector("#history-direction").addEventListener('click', () => { direction *= -1; renderHistory(); element.querySelector("#history-direction").focus() })
  }
  renderHistory()
}
