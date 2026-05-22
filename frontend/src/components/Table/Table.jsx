import './Table.css';

export default function Table({ columns, data, loading, emptyMessage = 'Nenhum registro encontrado', onRowClick }) {
  if (loading) {
    return (
      <div className="table-wrapper glass-card-solid">
        <table className="data-table">
          <thead>
            <tr>{columns.map((col, i) => <th key={i}>{col.label}</th>)}</tr>
          </thead>
          <tbody>
            {[...Array(5)].map((_, i) => (
              <tr key={i}>
                {columns.map((col, j) => (
                  <td key={j} style={col.align ? { textAlign: col.align } : {}}><div className="skeleton" style={{ height: '16px', width: '80%' }} /></td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="table-wrapper glass-card-solid">
      <table className="data-table">
        <thead>
          <tr>{columns.map((col, i) => (
            <th key={i} style={{ ...(col.width ? { width: col.width } : {}), ...(col.align ? { textAlign: col.align } : {}) }}>{col.label}</th>
          ))}</tr>
        </thead>
        <tbody>
          {data.length === 0 ? (
            <tr><td colSpan={columns.length} className="table-empty">{emptyMessage}</td></tr>
          ) : (
            data.map((row, i) => (
              <tr key={row.id || i} onClick={() => onRowClick?.(row)} className={onRowClick ? 'table-row-clickable' : ''}>
                {columns.map((col, j) => (
                  <td key={j} style={col.align ? { textAlign: col.align } : {}}>{col.render ? col.render(row) : row[col.key]}</td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
