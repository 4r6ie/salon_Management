/**
 * Client-side CSV export (opens directly in Excel / Google Sheets).
 * columns: [{ key, label }] — rows: array of objects.
 */
export function exportCsv(filename, columns, rows) {
    const esc = v => {
        const s =
            v === null || v === undefined
                ? ''
                : String(v);

        return /[",\n]/.test(s)
            ? `"${s.replace(/"/g, '""')}"`
            : s;
    };

    const lines = [
        columns.map(c => esc(c.label)).join(','),
        ...rows.map(r =>
            columns.map(c => esc(r[c.key])).join(',')
        )
    ];

    // BOM keeps Excel happy with ₱ and other non-ASCII characters.
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
        type: 'text/csv;charset=utf-8;'
    });

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
}
