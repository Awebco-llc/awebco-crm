import pdfMake from 'pdfmake/build/pdfmake';
import pdfFonts from 'pdfmake/build/vfs_fonts';
import type { TDocumentDefinitions } from 'pdfmake/interfaces';

pdfMake.addVirtualFileSystem(pdfFonts);

type WebsiteEstimate = {
  items: { label: string; quantity: string; unitPrice: string; amount: string }[];
  oneTimeTotal: string;
  monthlyCarePrice: string;
};

const BRAND_BLUE = '#003366';
const MUTED = '#586171';
const TITLE = 'Website Estimate';

export async function downloadWebsiteEstimate({ items, oneTimeTotal, monthlyCarePrice }: WebsiteEstimate) {
  const issuedOn = new Intl.DateTimeFormat('en-US', { dateStyle: 'long' }).format(new Date());
  const document: TDocumentDefinitions = {
    info: { title: TITLE, author: 'Awebco' },
    pageSize: 'LETTER',
    pageMargins: [44, 38, 44, 48],
    defaultStyle: { fontSize: 10, color: '#1C1F23' },
    images: { logo: new URL('/estimate-logo.png', window.location.href).href },
    footer: (page, pageCount) => ({
      margin: [44, 12, 44, 0],
      color: MUTED,
      fontSize: 9,
      text: `${page} / ${pageCount}`,
      alignment: 'right',
    }),
    content: [
      {
        columns: [
          { width: '*', stack: [{ image: 'logo', width: 172, margin: [0, 8, 0, 0] }] },
          {
            width: 'auto',
            alignment: 'right',
            lineHeight: 1.2,
            color: MUTED,
            stack: [
              { text: '217-903-5999', link: 'tel:+12179035999' },
              '806 Sheridan St.',
              'Danville, IL 61832',
              { text: 'awebco.com', link: 'https://awebco.com/', color: BRAND_BLUE },
            ],
          },
        ],
        margin: [0, 0, 0, 25],
      },
      { text: TITLE, fontSize: 29, bold: true, color: BRAND_BLUE },
      { text: issuedOn, fontSize: 11, color: MUTED, margin: [0, 5, 0, 20] },
      {
        table: {
          headerRows: 1,
          keepWithHeaderRows: 1,
          dontBreakRows: true,
          widths: ['*', 'auto', 'auto', 'auto'],
          body: [
            [
              { text: 'Item', bold: true, color: BRAND_BLUE, fillColor: '#EAF2FB' },
              { text: 'Qty', bold: true, color: BRAND_BLUE, fillColor: '#EAF2FB', alignment: 'right' },
              { text: 'Unit price', bold: true, color: BRAND_BLUE, fillColor: '#EAF2FB', alignment: 'right', noWrap: true },
              { text: 'Amount', bold: true, color: BRAND_BLUE, fillColor: '#EAF2FB', alignment: 'right' },
            ],
            ...items.map(({ label, quantity, unitPrice, amount }) => [
              { text: label },
              { text: quantity, alignment: 'right' as const },
              { text: unitPrice, alignment: 'right' as const },
              { text: amount, alignment: 'right' as const },
            ]),
          ],
        },
        layout: {
          hLineWidth: row => row === 0 ? 0 : 0.5,
          hLineColor: () => '#D6DBE3',
          vLineWidth: () => 0,
          paddingLeft: () => 10,
          paddingRight: () => 10,
          paddingTop: () => 8,
          paddingBottom: () => 8,
        },
      },
      {
        unbreakable: true,
        margin: [0, 18, 0, 0],
        stack: [
          {
            columns: [
              { text: 'One-time build total', fontSize: 13, bold: true, color: BRAND_BLUE },
              { text: oneTimeTotal, width: 'auto', fontSize: 15, bold: true, color: BRAND_BLUE, alignment: 'right' },
            ],
            margin: [10, 0, 10, 15],
          },
          {
            columns: [
              { text: 'Website care plan', fontSize: 13, bold: true, color: BRAND_BLUE, link: 'https://awebco.com/care/' },
              { text: `${monthlyCarePrice} / month`, width: 'auto', fontSize: 11, bold: true, alignment: 'right' },
            ],
            margin: [10, 0, 10, 6],
          },
          {
            ul: [
              'Domain name, shared hosting, and an SSL certificate',
              'Daily backups with restoration when needed, uptime monitoring, and security scans',
              'WordPress CMS and website editor, platform and plugin updates, and premium plugin licenses',
              'Security, bug, and technical fixes with priority support tickets',
              'Form tracking and monthly reporting',
            ],
            margin: [10, 0, 10, 0],
            lineHeight: 1.2,
          },
        ],
      },
    ],
  };

  await pdfMake.createPdf(document).download('Awebco Website Estimate.pdf');
}
