import Image from 'next/image';
import type { Proposal } from './Shared';

const formatCurrency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
}).format;

function formatDate(date: string) {
  if (!date) return '';
  return new Date(`${date}T00:00:00`).toLocaleDateString('en-US');
}

export default function ProposalPrintDocument({ proposal, companyName, contactName, subtotal }: {
  proposal: Proposal;
  companyName?: string;
  contactName?: string;
  subtotal: number;
}) {
  return (
    <article className="proposal-print-root">
      <header className="proposal-print-header">
        <div className="proposal-print-heading">
          <Image
            className="proposal-print-logo"
            src="/estimate-logo.png"
            alt="Awebco"
            width={900}
            height={186}
            loading="eager"
            unoptimized
          />
          <h1>{proposal.title}</h1>
        </div>
        <div className="proposal-print-details">
          <div>
            <h2>From</h2>
            <p><strong>Awebco</strong> · 217-903-5999</p>
            <p>806 Sheridan St. Danville, IL 61832</p>
            <p>www.awebco.com</p>
          </div>
          <div>
            <h2>Bill To</h2>
            <p><strong>{companyName}</strong></p>
            {contactName && <p><span className="proposal-print-label">Contact</span> {contactName}</p>}
          </div>
          <dl className="proposal-print-dates">
            <dt className="proposal-print-label">Date</dt>
            <dd>{formatDate(proposal.date)}</dd>
            <dt className="proposal-print-label">Valid Until</dt>
            <dd>{formatDate(proposal.validUntil)}</dd>
          </dl>
        </div>
      </header>

      <table className="proposal-print-items">
        <thead>
          <tr>
            <th scope="col">Item &amp; Description</th>
            <th scope="col">Qty</th>
            <th scope="col">Price</th>
            <th scope="col">Total</th>
          </tr>
        </thead>
        <tbody>
          {proposal.items.map(item => (
            <tr key={item.id}>
              <td>
                <strong className="proposal-print-text">{item.name}</strong>
                {item.description && <p className="proposal-print-description proposal-print-text">{item.description}</p>}
              </td>
              <td>{item.quantity}</td>
              <td>{formatCurrency(item.price)}</td>
              <td><strong>{formatCurrency(item.quantity * item.price)}</strong></td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="proposal-print-summary">
        <div className="proposal-print-notes">
          {proposal.notes && (
            <>
              <h2>Notes / Terms</h2>
              <p className="proposal-print-text">{proposal.notes}</p>
            </>
          )}
        </div>
        <dl className="proposal-print-totals">
          <div>
            <dt>Subtotal</dt>
            <dd>{formatCurrency(subtotal)}</dd>
          </div>
          <div>
            <dt>Total</dt>
            <dd>{formatCurrency(subtotal)}</dd>
          </div>
        </dl>
      </div>

      <section className="proposal-print-acceptance">
        <h2>Proposal / Estimate Acceptance:</h2>
        <dl>
          <div>
            <dt className="proposal-print-label">Today&apos;s Date</dt>
            <dd>{formatDate(proposal.signatureDate || '')}</dd>
          </div>
          <div>
            <dt className="proposal-print-label">Print Name</dt>
            <dd>{proposal.clientPrintedName}</dd>
          </div>
          <div>
            <dt className="proposal-print-label">Signature</dt>
            <dd>{proposal.signatureName}</dd>
          </div>
          <div>
            <dt className="proposal-print-label">Phone Number</dt>
            <dd>{proposal.clientPhone}</dd>
          </div>
          <div>
            <dt className="proposal-print-label">Email</dt>
            <dd>{proposal.clientEmail}</dd>
          </div>
        </dl>
      </section>
    </article>
  );
}
