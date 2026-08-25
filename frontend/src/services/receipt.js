import api from './api';

/**
 * Thermal receipt printing (58mm/80mm) via a hidden iframe — works with any
 * thermal printer driver and with the browser's "Save as PDF" destination.
 * No popup windows, so ad blockers never get in the way.
 */
export async function printReceipt(saleId, width = '80mm') {
    const [{ data: sale }, { data: settings }] = await Promise.all([
        api.get(`/sales/${saleId}`),
        api.get('/settings')
    ]);

    const salon = settings.salon_info || {};

    const peso = n =>
        `₱${Number(n || 0).toLocaleString('en-PH', {
            minimumFractionDigits: 2
        })}`;

    const when = s => {
        const d = new Date(s);
        return isNaN(d.getTime())
            ? String(s).replace('T', ' ').slice(0, 16)
            : d.toLocaleString('en-PH', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit'
              });
    };

    const esc = s =>
        String(s ?? '').replace(/[&<>"]/g, ch => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;'
        })[ch]);

    const itemRows = sale.items
        .map(
            it => `
        <tr>
            <td colspan="3" class="name">${esc(it.description)}</td>
        </tr>
        <tr class="sub">
            <td>${it.quantity} × ${peso(it.unit_price)}</td>
            <td>${it.discount_amount ? `−${peso(it.discount_amount)}` : ''}</td>
            <td class="r">${peso(it.line_total)}</td>
        </tr>`
        )
        .join('');

    const payRows = (sale.payments || [])
        .map(
            p => `
        <tr>
            <td>${esc(p.payment_method)} ${p.status !== 'PAID' ? `(${esc(p.status)})` : ''}</td>
            <td></td>
            <td class="r">${peso(p.amount)}</td>
        </tr>`
        )
        .join('');

    const html = `
<!doctype html>
<html>
<head>
<meta charset="utf-8">
<title>Receipt ${esc(sale.sale_number)}</title>
<style>
    @page { margin: 0 3mm; size: ${width} auto; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
        font-family: 'Courier New', Courier, monospace;
        font-size: 11px;
        width: ${width};
        color: #000;
        padding: 4mm 0;
    }
    .center { text-align: center; }
    .r { text-align: right; }
    h1 { font-size: 15px; letter-spacing: 1px; text-transform: uppercase; }
    .muted { color: #333; }
    table { width: 100%; border-collapse: collapse; }
    td { padding: 1px 0; vertical-align: top; }
    tr.sub td { padding-bottom: 3px; }
    .name { font-weight: bold; }
    .sep { border-top: 1px dashed #000; margin: 6px 0; }
    .total { font-size: 13px; font-weight: bold; }
    .thanks { margin-top: 8px; text-align: center; line-height: 1.5; }
</style>
</head>
<body>
    <div class="center">
        <h1>${esc(salon.name || 'Salon')}</h1>
        ${salon.address ? `<div class="muted">${esc(salon.address)}</div>` : ''}
        ${salon.phone ? `<div class="muted">Tel: ${esc(salon.phone)}</div>` : ''}
    </div>

    <div class="sep"></div>

    <table>
        <tr><td>Receipt #:</td><td class="r">${esc(sale.sale_number)}</td></tr>
        <tr><td>Date:</td><td class="r">${when(sale.created_at)}</td></tr>
        <tr><td>Cashier:</td><td class="r">${esc(sale.created_by)}</td></tr>
        ${sale.staff_name ? `<tr><td>Stylist:</td><td class="r">${esc(sale.staff_name)}</td></tr>` : ''}
        <tr><td>Customer:</td><td class="r">${esc(sale.customer_name || 'Walk-in')}</td></tr>
    </table>

    <div class="sep"></div>

    <table>${itemRows}</table>

    <div class="sep"></div>

    <table>
        <tr><td>Subtotal</td><td></td><td class="r">${peso(sale.subtotal)}</td></tr>
        ${Number(sale.discount_amount) ? `<tr><td>Discount</td><td></td><td class="r">−${peso(sale.discount_amount)}</td></tr>` : ''}
        <tr class="total"><td>TOTAL</td><td></td><td class="r">${peso(sale.total_amount)}</td></tr>
    </table>

    <div class="sep"></div>

    <table>${payRows}</table>

    <p class="thanks">
        Thank you for visiting!<br>
        ${esc(salon.name || '')}
    </p>
</body>
</html>`;

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';

    document.body.appendChild(iframe);

    iframe.srcdoc = html;

    iframe.onload = () => {
        try {
            iframe.contentWindow.focus();
            iframe.contentWindow.print();
        } finally {
            setTimeout(() => iframe.remove(), 60_000);
        }
    };
}
