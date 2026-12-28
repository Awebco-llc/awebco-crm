'use client';

import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Search, Plus, FileText, Download, Mail, Trash2, ArrowLeft, ChevronUp, ChevronDown, ChevronsUpDown, Copy, GripVertical } from 'lucide-react';
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Company, Contact, TeamMember, ProductService, Proposal, ProposalItem, Deal } from './Shared';
import { createProposal, updateProposal, deleteProposal, updateDeal } from '@/lib/crmStore';
import { formatWebsitePrice, WEBSITE_ADD_ONS, type WebsiteAddOn } from '@/lib/websitePricing';
import ProposalPrintDocument from './ProposalPrintDocument';

function parseCatalogPrice(value: string): number | null {
  const amount = value.replace(/[$,\s]/g, '');
  const price = Number(amount);
  return amount && Number.isFinite(price) ? price : null;
}

function formatCatalogPrice(value: string) {
  const price = parseCatalogPrice(value);
  if (!value.trim()) return '$0.00';
  if (price === null) return value;

  return price.toLocaleString(undefined, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function calculateSubtotal(items: ProposalItem[]) {
  return items.reduce((sum, item) => sum + (item.quantity * item.price), 0);
}

type ProposalItemFields = Omit<ProposalItem, 'id'>;
type ProposalDraft = Pick<Proposal, 'title' | 'notes' | 'template'> & { items: ProposalItemFields[] };

const BLANK_PROPOSAL_ITEM: ProposalItemFields = { name: '', description: '', quantity: 1, price: 0 };
const BLANK_PROPOSAL: ProposalDraft = { title: 'New Proposal', items: [BLANK_PROPOSAL_ITEM], notes: '' };
const WEBSITE_PROPOSAL_TITLE = 'Website Proposal';
const WEBSITE_PROPOSAL_CATALOG_ITEMS = [
  { name: 'CMS Website Design & Development', quantity: 1 },
  { name: 'Pages', quantity: 1 },
  { name: 'Contact Forms', quantity: 1 },
];
const WEBSITE_PROPOSAL_NOTES = 'Care Plan: $69/mo (starts after launch, billed on the 1st)';

function catalogDescriptionText(description: string) {
  const template = document.createElement('template');
  template.innerHTML = description.replace(/<br\b[^>]*>|<\/(?:p|div|li)>/gi, '\n');
  return template.content.textContent?.trim() ?? '';
}

function findCatalogProducts(products: ProductService[], name: string) {
  return products.filter(product => product.name.trim().toLowerCase() === name.toLowerCase());
}

function prepareProposalForEditing(proposal: Proposal): Proposal {
  // Older proposals saved the creation date automatically, even when unsigned.
  if (proposal.signatureDate && !proposal.signatureDateEntered && !proposal.signatureName?.trim()) {
    proposal = { ...proposal, signatureDate: '' };
  }

  const usedIds = new Set<string>();
  const items = proposal.items.map(item => {
    const id = item.id && !usedIds.has(item.id) ? item.id : crypto.randomUUID();
    usedIds.add(id);
    return id === item.id ? item : { ...item, id };
  });
  const itemNames = new Set(items.map(item => item.name?.trim().toLowerCase()));
  const isWebsiteProposal = proposal.template === 'website'
    || proposal.title.trim().toLowerCase() === WEBSITE_PROPOSAL_TITLE.toLowerCase()
    || proposal.notes?.includes(WEBSITE_PROPOSAL_NOTES)
    || WEBSITE_PROPOSAL_CATALOG_ITEMS.every(({ name }) => itemNames.has(name.toLowerCase()));

  return isWebsiteProposal ? { ...proposal, items, template: 'website' } : { ...proposal, items };
}

function SortableProposalItemRow({ item, onUpdate, onDuplicate, onRemove }: {
  item: ProposalItem;
  onUpdate: (id: string, fields: Partial<ProposalItemFields>) => void;
  onDuplicate: (id: string) => void;
  onRemove: (id: string) => void;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  const itemLabel = item.name || 'line item';

  return (
    <tr
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform && { ...transform, x: 0 }), transition }}
      className={`border-b border-[#E2E4E9] ${isDragging ? 'relative z-10 bg-blue-50' : 'bg-white'}`}
    >
      <td className="px-1 py-3 align-top">
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={`Reorder ${itemLabel}`}
          title="Drag to reorder"
          className="touch-none cursor-grab rounded-md p-1.5 text-[#667085] hover:bg-gray-100 hover:text-[#1061E3] focus-visible:outline-2 focus-visible:outline-[#1061E3] active:cursor-grabbing"
        >
          <GripVertical aria-hidden="true" className="size-4" />
        </button>
      </td>
      <td className="px-2 py-3 align-top">
        <input
          type="text"
          value={item.name}
          onChange={event => onUpdate(item.id, { name: event.target.value })}
          placeholder="Item name"
          className="w-full text-sm font-semibold text-[#1C1F23] bg-transparent border-none outline-none focus:ring-1 focus:ring-[#1061E3] rounded px-1 -ml-1 mb-1"
        />
        <textarea
          value={item.description}
          onChange={event => onUpdate(item.id, { description: event.target.value })}
          placeholder="Description (optional)"
          className="w-full text-xs text-[#8E9299] bg-transparent border-none outline-none focus:ring-1 focus:ring-[#1061E3] rounded px-1 -ml-1 resize-y"
          rows={2}
        />
      </td>
      <td className="px-2 py-3 align-top">
        <input
          type="number"
          value={item.quantity}
          min="1"
          onChange={event => onUpdate(item.id, { quantity: parseFloat(event.target.value) || 0 })}
          className="w-full text-sm text-[#4A4D53] bg-transparent border-none outline-none focus:ring-1 focus:ring-[#1061E3] rounded text-right px-1"
        />
      </td>
      <td className="px-2 py-3 align-top">
        <div className="flex items-center justify-end gap-1">
          <span className="text-sm text-[#8E9299]">$</span>
          <input
            type="number"
            value={item.price}
            min="0"
            onChange={event => onUpdate(item.id, { price: parseFloat(event.target.value) || 0 })}
            className="w-20 text-sm text-[#4A4D53] bg-transparent border-none outline-none focus:ring-1 focus:ring-[#1061E3] rounded text-right px-1"
          />
        </div>
      </td>
      <td className="px-2 py-3 pt-4 text-right align-top text-sm font-semibold text-[#1C1F23]">
        ${(item.quantity * item.price).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
      </td>
      <td className="px-2 py-3 align-top">
        <div className="flex justify-end gap-1">
          <button
            type="button"
            aria-label={`Duplicate ${itemLabel}`}
            title="Duplicate row"
            onClick={() => onDuplicate(item.id)}
            className="rounded-md p-1.5 text-[#667085] hover:bg-blue-50 hover:text-[#1061E3] focus-visible:outline-2 focus-visible:outline-[#1061E3]"
          >
            <Copy aria-hidden="true" className="size-4" />
          </button>
          <button
            type="button"
            aria-label={`Remove ${itemLabel}`}
            title="Remove row"
            onClick={() => onRemove(item.id)}
            className="rounded-md p-1.5 text-[#667085] hover:bg-[#FEE2E2] hover:text-[#D32F2F] focus-visible:outline-2 focus-visible:outline-[#1061E3]"
          >
            <Trash2 aria-hidden="true" className="size-4" />
          </button>
        </div>
      </td>
    </tr>
  );
}

export default function ProposalsView({
  teamMembers,
  companies,
  contacts,
  deals,
  products = [],
  proposals,
  setProposals,
  currentUserId,
  openRowId,
  onCloseRow
}: {
  teamMembers: TeamMember[],
  companies: Company[],
  contacts: Contact[],
  deals: Deal[],
  products?: ProductService[],
  proposals: Proposal[],
  setProposals: React.Dispatch<React.SetStateAction<Proposal[]>>,
  currentUserId?: string,
  openRowId?: string,
  onCloseRow?: () => void
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeView, setActiveView] = useState<'list' | 'edit'>('list');
  const [currentDoc, setCurrentDoc] = useState<Proposal | null>(null);
  const [websiteProposalError, setWebsiteProposalError] = useState('');
  const [websiteAddOnError, setWebsiteAddOnError] = useState('');
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  React.useEffect(() => {
    if (openRowId) {
      const propToOpen = proposals.find(p => p.id === openRowId);
      if (propToOpen) {
        setWebsiteAddOnError('');
        setCurrentDoc(prepareProposalForEditing(propToOpen));
        setActiveView('edit');
      }
    }
  }, [openRowId, proposals]);

  const [sortConfig, setSortConfig] = useState<{ column: string; direction: 'asc' | 'desc' } | null>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('awebco_proposals_sort_config');
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch (e) {
          console.error(e);
        }
      }
    }
    return null;
  });

  React.useEffect(() => {
    if (sortConfig) {
      localStorage.setItem('awebco_proposals_sort_config', JSON.stringify(sortConfig));
    } else {
      localStorage.removeItem('awebco_proposals_sort_config');
    }
  }, [sortConfig]);

  const handleSort = (column: string) => {
    setSortConfig(prev => {
      if (prev?.column !== column) return { column, direction: 'asc' };
      if (prev.direction === 'asc') return { column, direction: 'desc' };
      return null;
    });
  };

  const renderSortIcon = (column: string) => {
    if (sortConfig?.column === column) {
      return sortConfig.direction === 'asc'
        ? <ChevronUp className="w-3.5 h-3.5 text-[#1061E3] shrink-0" />
        : <ChevronDown className="w-3.5 h-3.5 text-[#1061E3] shrink-0" />;
    }
    return <ChevronsUpDown className="w-3.5 h-3.5 text-[#C8CDD5] shrink-0 opacity-0 group-hover/th:opacity-100 transition-opacity" />;
  };

  const filteredProposals = useMemo(() => {
    const list = proposals.filter(p => 
      p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      companies.find(c => c.id === p.companyId)?.name.toLowerCase().includes(searchQuery.toLowerCase())
    );

    if (!sortConfig) return list;

    return [...list].sort((a, b) => {
      let aVal = '';
      let bVal = '';

      if (sortConfig.column === 'title') {
        aVal = a.title;
        bVal = b.title;
      } else if (sortConfig.column === 'company') {
        aVal = companies.find(c => c.id === a.companyId)?.name || '';
        bVal = companies.find(c => c.id === b.companyId)?.name || '';
      } else if (sortConfig.column === 'date') {
        const valA = a.date;
        const valB = b.date;
        if (!valA && !valB) return 0;
        if (!valA) return 1;
        if (!valB) return -1;
        const timeA = new Date(valA).getTime();
        const timeB = new Date(valB).getTime();
        if (isNaN(timeA) && isNaN(timeB)) return 0;
        if (isNaN(timeA)) return 1;
        if (isNaN(timeB)) return -1;
        return sortConfig.direction === 'asc' ? timeA - timeB : timeB - timeA;
      } else if (sortConfig.column === 'total') {
        const totalA = calculateSubtotal(a.items);
        const totalB = calculateSubtotal(b.items);
        return sortConfig.direction === 'asc' ? totalA - totalB : totalB - totalA;
      } else if (sortConfig.column === 'status') {
        aVal = a.status;
        bVal = b.status;
      }

      const cmp = aVal.toLowerCase().localeCompare(bVal.toLowerCase());
      return sortConfig.direction === 'asc' ? cmp : -cmp;
    });
  }, [proposals, searchQuery, companies, sortConfig]);

  const handleCreateNew = (draft = BLANK_PROPOSAL) => {
    const companyId = companies[0]?.id || '';
    setWebsiteProposalError('');
    setWebsiteAddOnError('');
    setCurrentDoc({
      ...draft,
      id: Date.now().toString(),
      companyId,
      contactId: contacts.find(contact => contact.companyId === companyId)?.id || '',
      dealId: deals.find(deal => deal.companyId === companyId)?.id ?? '',
      date: new Date().toISOString().split('T')[0],
      validUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      items: draft.items.map(item => ({ ...item, id: crypto.randomUUID() })),
      status: 'Draft',
      clientPrintedName: '',
      signatureName: '',
      signatureDate: '',
    });
    setActiveView('edit');
  };

  const handleCreateWebsiteProposal = () => {
    const items: ProposalItemFields[] = [];
    for (const { name, quantity } of WEBSITE_PROPOSAL_CATALOG_ITEMS) {
      const matches = findCatalogProducts(products, name);
      if (matches.length === 0) {
        setWebsiteProposalError(`${name} could not be found in the Price Catalog.`);
        return;
      }
      if (matches.length > 1) {
        setWebsiteProposalError(`The Price Catalog has more than one entry for ${name}. Give each entry a unique name to use this template.`);
        return;
      }

      const [product] = matches;
      const price = parseCatalogPrice(product.price);
      if (price === null) {
        setWebsiteProposalError(`Set a numeric price for ${name} in the Price Catalog to use this template.`);
        return;
      }
      items.push({ name: product.name, description: catalogDescriptionText(product.description || ''), quantity, price });
    }

    handleCreateNew({ title: WEBSITE_PROPOSAL_TITLE, template: 'website', items, notes: WEBSITE_PROPOSAL_NOTES });
  };

  const handleSave = async () => {
    if (currentDoc) {
      setProposals(prev => {
        const index = prev.findIndex(p => p.id === currentDoc.id);
        if (index > -1) {
          const newArr = [...prev];
          newArr[index] = currentDoc;
          return newArr;
        } else {
          return [...prev, currentDoc];
        }
      });
      
      try {
        const isExisting = proposals.some(p => p.id === currentDoc.id);
        if (isExisting) {
          await updateProposal(currentDoc.id, currentDoc);
        } else {
          const { id, ...docWithoutId } = currentDoc;
          await createProposal(docWithoutId);
        }

        // Bidirectional sync: if proposal is Accepted or Declined and has a linked deal
        if (currentDoc.dealId) {
          if (currentDoc.status === 'Accepted') {
            await updateDeal(currentDoc.dealId, { status: 'WON' });
          } else if (currentDoc.status === 'Declined') {
            await updateDeal(currentDoc.dealId, { status: 'LOST' });
          }
        }
      } catch (e) {
        console.error('Failed to save proposal to Firebase', e);
      }
      
      setActiveView('list');
      onCloseRow?.();
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const updateItems = (update: (items: ProposalItem[]) => ProposalItem[]) => {
    setCurrentDoc(proposal => proposal && { ...proposal, items: update(proposal.items) });
  };

  const addItem = (fields: ProposalItemFields) => {
    const item = { ...fields, id: crypto.randomUUID() };
    updateItems(items => item.websiteAddOnId && items.some(row => row.websiteAddOnId === item.websiteAddOnId)
      ? items
      : [...items, item]);
  };

  const toggleWebsiteAddOn = (addOn: WebsiteAddOn, checked: boolean) => {
    setWebsiteAddOnError('');
    if (!checked) {
      updateItems(items => items.filter(item => item.websiteAddOnId !== addOn.id));
      return;
    }

    const item: ProposalItemFields = { name: addOn.label, description: '', quantity: 1, price: addOn.price, websiteAddOnId: addOn.id };
    if ('catalogProductName' in addOn) {
      const matches = findCatalogProducts(products, addOn.catalogProductName);
      if (matches.length !== 1) {
        setWebsiteAddOnError(matches.length === 0
          ? `${addOn.catalogProductName} could not be found in the Price Catalog.`
          : `The Price Catalog has more than one entry for ${addOn.catalogProductName}. Give each entry a unique name to use this add-on.`);
        return;
      }

      const [product] = matches;
      item.name = product.name;
      item.description = catalogDescriptionText(product.description || '');
    }

    addItem(item);
  };

  const updateItem = (id: string, fields: Partial<ProposalItemFields>) => {
    updateItems(items => items.map(item => item.id === id ? { ...item, ...fields } : item));
  };

  const duplicateItem = (id: string) => {
    const copyId = crypto.randomUUID();
    updateItems(items => items.flatMap(item => {
      if (item.id !== id) return [item];
      const copy = { ...item, id: copyId };
      delete copy.websiteAddOnId;
      return [item, copy];
    }));
  };

  const removeItem = (id: string) => {
    updateItems(items => items.filter(item => item.id !== id));
  };

  const handleItemDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;

    updateItems(items => {
      const from = items.findIndex(item => item.id === active.id);
      const to = items.findIndex(item => item.id === over.id);
      return from >= 0 && to >= 0 ? arrayMove(items, from, to) : items;
    });
  };

  if (activeView === 'edit' && currentDoc) {
    const subtotal = calculateSubtotal(currentDoc.items);
    const isWebsiteProposal = currentDoc.template === 'website';
    const availableDeals = deals.filter(deal => deal.companyId === currentDoc.companyId);
    const company = companies.find(company => company.id === currentDoc.companyId);
    const contact = contacts.find(contact => contact.id === currentDoc.contactId && contact.companyId === currentDoc.companyId);
    
    return (
      <div className="@container flex-grow flex flex-col overflow-hidden absolute inset-0 bg-gray-50 z-10">
        {typeof document !== 'undefined' && createPortal(
          <ProposalPrintDocument
            proposal={currentDoc}
            companyName={company?.name}
            contactName={contact ? `${contact.firstName} ${contact.lastName}` : undefined}
            subtotal={subtotal}
          />,
          document.body
        )}
        {/* Editor Top Bar */}
        <div className="min-h-16 md:h-16 bg-white border-b border-[#E2E4E9] flex flex-col sm:flex-row items-stretch sm:items-center justify-between p-4 md:px-6 gap-3 shrink-0">
          <button 
            onClick={() => { setActiveView('list'); onCloseRow?.(); }}
            className="flex items-center gap-2 text-[#4A4D53] hover:text-[#1061E3] font-semibold transition-colors justify-center sm:justify-start"
          >
            <ArrowLeft className="w-5 h-5" />
            Back to Proposals
          </button>
          <div className="flex flex-wrap gap-2 justify-center sm:justify-end">
            <button 
              onClick={() => alert('Simulating email sending...')}
              className="px-3 py-2 md:px-4 md:py-2 rounded-md text-sm font-semibold border border-[#E2E4E9] bg-white text-[#1C1F23] hover:bg-gray-50 transition-colors flex items-center gap-2 justify-center"
            >
              <Mail className="w-4 h-4" />
              Email
            </button>
            <button 
              onClick={handlePrint}
              className="px-3 py-2 md:px-4 md:py-2 rounded-md text-sm font-semibold border border-[#E2E4E9] bg-white text-[#1C1F23] hover:bg-gray-50 transition-colors flex items-center gap-2 justify-center"
            >
              <Download className="w-4 h-4" />
              Print
            </button>
            <button 
              onClick={handleSave}
              className="px-3 py-2 md:px-4 md:py-2 rounded-md text-sm font-semibold bg-[#1061E3] text-white hover:bg-blue-700 transition-colors flex items-center gap-2 justify-center"
            >
              Save
            </button>
          </div>
        </div>

        {/* Invoice Form Area */}
        <div className={`flex min-h-0 flex-grow gap-5 overflow-y-auto p-4 md:p-8 ${isWebsiteProposal ? 'flex-col items-center @min-[50rem]:flex-row @min-[50rem]:items-start @min-[50rem]:justify-center' : 'items-start justify-center'}`}>
          <div className="w-full min-w-0 max-w-4xl bg-white rounded-lg shadow-sm border border-[#E2E4E9] p-4 md:p-8">
            {/* Header section */}
            <div className="flex flex-col md:flex-row justify-between items-stretch md:items-start gap-6 mb-8 border-b border-[#E2E4E9] pb-8">
              <div className="w-full md:w-1/2 md:pr-4">
                <input 
                  type="text" 
                  value={currentDoc.title}
                  onChange={(e) => setCurrentDoc({...currentDoc, title: e.target.value})}
                  className="text-3xl font-bold text-[#1C1F23] border-none outline-none focus:ring-2 focus:ring-[#1061E3] rounded px-2 -mx-2 w-full mb-4 bg-transparent"
                  placeholder="Proposal Title"
                />
                
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#8E9299] mb-1 uppercase tracking-wider">Date</label>
                    <input 
                      type="date"
                      value={currentDoc.date}
                      onChange={(e) => setCurrentDoc({...currentDoc, date: e.target.value})}
                      className="text-sm text-[#4A4D53] border border-[#E2E4E9] rounded px-2 py-1 outline-none w-full max-w-[150px] bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#8E9299] mb-1 uppercase tracking-wider">Valid Until</label>
                    <input 
                      type="date"
                      value={currentDoc.validUntil}
                      onChange={(e) => setCurrentDoc({...currentDoc, validUntil: e.target.value})}
                      className="text-sm text-[#4A4D53] border border-[#E2E4E9] rounded px-2 py-1 outline-none w-full max-w-[150px] bg-white"
                    />
                  </div>
                </div>

                <div className="mt-6 text-sm text-[#4A4D53] leading-relaxed">
                  <label className="block text-xs font-semibold text-[#8E9299] mb-1 uppercase tracking-wider">From</label>
                  <p className="font-bold text-[#1C1F23]">Awebco</p>
                  <p>217-903-5999</p>
                  <p>806 Sheridan St. Danville, IL 61832</p>
                  <p>www.awebco.com</p>
                </div>
              </div>
              
              <div className="w-full md:w-1/3 bg-[#F9FAFB] p-4 rounded-md border border-[#E2E4E9]">
                <label className="block text-xs font-semibold text-[#8E9299] mb-1 uppercase tracking-wider">Bill To</label>
                <select 
                  value={currentDoc.companyId}
                  onChange={(e) => {
                    const companyId = e.target.value;
                    const matchingDealId = deals.find(deal => deal.companyId === companyId)?.id ?? '';
                    setCurrentDoc({
                      ...currentDoc,
                      companyId,
                      contactId: contacts.find(contact => contact.companyId === companyId)?.id || '',
                      dealId: matchingDealId
                    });
                  }}
                  className="w-full text-base font-semibold text-[#1C1F23] bg-transparent border-none outline-none focus:ring-2 focus:ring-[#1061E3] rounded -ml-1 py-1 mb-2 appearance-none cursor-pointer"
                >
                  <option value="" disabled>Select Company</option>
                  {companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                
                <label className="block text-xs font-semibold text-[#8E9299] mt-2 mb-1 uppercase tracking-wider">Contact</label>
                <select 
                  value={currentDoc.contactId}
                  onChange={(e) => setCurrentDoc({...currentDoc, contactId: e.target.value})}
                  className="w-full text-sm text-[#4A4D53] bg-transparent border-none outline-none focus:ring-2 focus:ring-[#1061E3] rounded -ml-1 py-1 appearance-none cursor-pointer"
                >
                  <option value="">No specific contact</option>
                  {contacts.filter(c => c.companyId === currentDoc.companyId).map(c => (
                    <option key={c.id} value={c.id}>{c.firstName} {c.lastName}</option>
                  ))}
                </select>

                <div>
                  <label className="block text-xs font-semibold text-[#8E9299] mt-2 mb-1 uppercase tracking-wider">Deal</label>
                  <select
                    value={currentDoc.dealId || ''}
                    onChange={(e) => setCurrentDoc({...currentDoc, dealId: e.target.value})}
                    className="w-full text-sm text-[#4A4D53] bg-transparent border-none outline-none focus:ring-2 focus:ring-[#1061E3] rounded -ml-1 py-1 appearance-none cursor-pointer"
                  >
                    <option value="">No linked deal</option>
                    {availableDeals.map(deal => (
                      <option key={deal.id} value={deal.id}>{deal.name}</option>
                    ))}
                  </select>

                  <label className="block text-xs font-semibold text-[#8E9299] mt-2 mb-1 uppercase tracking-wider">Status</label>
                  <select
                    value={currentDoc.status}
                    onChange={(e) => setCurrentDoc({...currentDoc, status: e.target.value as Proposal['status']})}
                    className="w-full text-sm text-[#4A4D53] bg-transparent border-none outline-none focus:ring-2 focus:ring-[#1061E3] rounded -ml-1 py-1 appearance-none cursor-pointer"
                  >
                    <option value="Draft">Draft</option>
                    <option value="Sent">Sent</option>
                    <option value="Accepted">Accepted</option>
                    <option value="Declined">Declined</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Line Items */}
            <div className="mb-8 overflow-x-auto">
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleItemDragEnd}>
                <table className="w-full text-left border-collapse min-w-[700px] md:min-w-0">
                  <thead>
                    <tr className="border-b-2 border-[#1C1F23]">
                      <th scope="col" className="w-10"><span className="sr-only">Reorder</span></th>
                      <th className="py-3 px-2 text-xs font-bold text-[#1C1F23] uppercase tracking-wide">Item & Description</th>
                      <th className="py-3 px-2 text-xs font-bold text-[#1C1F23] uppercase tracking-wide w-24 text-right">Qty</th>
                      <th className="py-3 px-2 text-xs font-bold text-[#1C1F23] uppercase tracking-wide w-32 text-right">Price</th>
                      <th className="py-3 px-2 text-xs font-bold text-[#1C1F23] uppercase tracking-wide w-32 text-right">Total</th>
                      <th scope="col" className="w-20"><span className="sr-only">Row actions</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    <SortableContext items={currentDoc.items.map(item => item.id)} strategy={verticalListSortingStrategy}>
                      {currentDoc.items.map(item => (
                        <SortableProposalItemRow
                          key={item.id}
                          item={item}
                          onUpdate={updateItem}
                          onDuplicate={duplicateItem}
                          onRemove={removeItem}
                        />
                      ))}
                    </SortableContext>
                    <tr>
                      <td colSpan={6} className="py-4">
                        <div className="flex items-center gap-4">
                          <button
                            type="button"
                            onClick={() => addItem(BLANK_PROPOSAL_ITEM)}
                            className="text-sm font-semibold text-[#1061E3] hover:text-blue-700 flex items-center gap-1"
                          >
                            <Plus className="w-4 h-4" /> Add Blank Item
                          </button>
                          <div className="relative">
                            <select
                              onChange={event => {
                                const product = products.find(item => item.id === event.target.value);
                                if (product) {
                                  addItem({
                                    name: product.name,
                                    description: product.description,
                                    quantity: 1,
                                    price: parseFloat(product.price) || 0,
                                  });
                                }
                                event.target.value = '';
                              }}
                              className="text-sm font-semibold text-[#1061E3] hover:text-blue-700 bg-transparent outline-none cursor-pointer appearance-none pr-4"
                              defaultValue=""
                            >
                              <option value="" disabled>+ Add from Catalog...</option>
                              {products.map(product => <option key={product.id} value={product.id}>{product.name} ({formatCatalogPrice(product.price)})</option>)}
                            </select>
                          </div>
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </DndContext>
            </div>

            {/* Totals & Notes */}
            <div className="flex flex-col md:flex-row justify-between items-stretch md:items-start gap-6">
              <div className="w-full md:w-1/2">
                <label className="block text-xs font-semibold text-[#8E9299] mb-1 uppercase tracking-wider">Notes / Terms</label>
                <textarea 
                  value={currentDoc.notes}
                  onChange={(e) => setCurrentDoc({...currentDoc, notes: e.target.value})}
                  placeholder="Thank you for your business..."
                  className="w-full text-sm text-[#4A4D53] bg-[#F9FAFB] border border-[#E2E4E9] outline-none focus:ring-2 focus:ring-[#1061E3] rounded p-3 min-h-[100px] resize-y"
                />
              </div>
              
              <div className="w-full md:w-1/3">
                <div className="flex justify-between py-2 border-b border-[#E2E4E9]">
                  <span className="text-sm font-semibold text-[#8E9299]">Subtotal</span>
                  <span className="text-sm font-semibold text-[#1C1F23]">
                    ${subtotal.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}
                  </span>
                </div>
                <div className="flex justify-between py-4">
                  <span className="text-base font-bold text-[#1C1F23] uppercase tracking-wide">Total</span>
                  <span className="text-lg font-bold text-[#1061E3]">
                    ${subtotal.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-10">
              <div className="border-t border-[#E2E4E9] pt-8">
                <h4 className="text-sm font-bold text-[#1C1F23] mb-4 uppercase tracking-wider">Proposal / Estimate Acceptance:</h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div>
                    <label className="block text-xs font-semibold text-[#8E9299] mb-1 uppercase tracking-wider">Today&apos;s Date</label>
                    <input
                      type="date"
                      value={currentDoc.signatureDate || ''}
                      onChange={(e) => setCurrentDoc({ ...currentDoc, signatureDate: e.target.value, signatureDateEntered: true })}
                      className="w-full max-w-[180px] text-sm text-[#4A4D53] border border-[#E2E4E9] rounded px-2 py-1 outline-none bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#8E9299] mb-1 uppercase tracking-wider">Print Name</label>
                    <input
                      type="text"
                      value={currentDoc.clientPrintedName || ''}
                      onChange={(e) => setCurrentDoc({ ...currentDoc, clientPrintedName: e.target.value })}
                      placeholder="Printed name"
                      className="w-full text-sm text-[#4A4D53] border border-[#E2E4E9] rounded px-3 py-2 outline-none focus:ring-2 focus:ring-[#1061E3] bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#8E9299] mb-1 uppercase tracking-wider">Signature</label>
                    <input
                      type="text"
                      value={currentDoc.signatureName || ''}
                      onChange={(e) => setCurrentDoc({ ...currentDoc, signatureName: e.target.value })}
                      placeholder="Signature"
                      className="w-full text-sm text-[#4A4D53] border border-[#E2E4E9] rounded px-3 py-2 outline-none focus:ring-2 focus:ring-[#1061E3] bg-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="clientPhone" className="block text-xs font-semibold text-[#8E9299] mb-1 uppercase tracking-wider">Phone Number</label>
                    <input
                      type="tel" id="clientPhone"
                      value={currentDoc.clientPhone || ''}
                      onChange={(e) => setCurrentDoc({ ...currentDoc, clientPhone: e.target.value })}
                      placeholder="Phone Number"
                      className="w-full text-sm text-[#4A4D53] border border-[#E2E4E9] rounded px-3 py-2 outline-none focus:ring-2 focus:ring-[#1061E3] bg-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="clientEmail" className="block text-xs font-semibold text-[#8E9299] mb-1 uppercase tracking-wider">Email</label>
                    <input
                      type="email" id="clientEmail"
                      value={currentDoc.clientEmail || ''}
                      onChange={(e) => setCurrentDoc({ ...currentDoc, clientEmail: e.target.value })}
                      placeholder="Email"
                      className="w-full text-sm text-[#4A4D53] border border-[#E2E4E9] rounded px-3 py-2 outline-none focus:ring-2 focus:ring-[#1061E3] bg-white"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
          {isWebsiteProposal && (
            <aside aria-labelledby="proposal-add-ons-heading" className="order-first w-full max-w-4xl shrink-0 rounded-lg border border-[#E2E4E9] bg-white p-4 shadow-sm @min-[50rem]:sticky @min-[50rem]:top-0 @min-[50rem]:order-none @min-[50rem]:w-64">
              <h2 id="proposal-add-ons-heading" className="text-base font-semibold text-[#1C1F23]">Add-ons</h2>
              {websiteAddOnError && (
                <p role="alert" className="mt-2 text-xs text-[#B91C1C]">{websiteAddOnError}</p>
              )}
              <div className="mt-3 grid gap-2 @min-[38rem]:grid-cols-2 @min-[50rem]:grid-cols-1">
                {WEBSITE_ADD_ONS.map(addOn => (
                  <label key={addOn.id} className="flex cursor-pointer items-center gap-2 rounded-md border border-[#E2E4E9] px-2.5 py-2.5 text-sm hover:bg-gray-50 has-checked:border-[#9DC4FF] has-checked:bg-[#F0F6FF]">
                    <input
                      type="checkbox"
                      checked={currentDoc.items.some(item => item.websiteAddOnId === addOn.id)}
                      onChange={event => toggleWebsiteAddOn(addOn, event.target.checked)}
                      className="size-4 shrink-0 accent-[#1061E3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1061E3]"
                    />
                    <span className="min-w-0 flex-1 font-medium text-[#1C1F23]">{addOn.label}</span>
                    <span className="shrink-0 tabular-nums text-[#586171]">{formatWebsitePrice(addOn.price)}</span>
                  </label>
                ))}
              </div>
            </aside>
          )}
        </div>
      </div>
    );
  }

  // --- List View ---
  return (
    <div className="flex-grow flex flex-col overflow-hidden absolute inset-0">
      <header className="min-h-16 bg-white border-b border-[#E2E4E9] flex flex-col md:flex-row items-stretch md:items-center justify-between p-4 md:px-6 gap-3 shrink-0">
        <div className="bg-[#F0F2F5] rounded-md px-3 py-2 flex items-center gap-2 w-full md:w-[300px] focus-within:ring-2 focus-within:ring-[#1061E3] transition-shadow">
          <Search className="w-4 h-4 text-[#8E9299]" />
          <input 
            type="text"
            placeholder={`Search Proposals...`}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="bg-transparent border-none outline-none text-sm w-full text-[#1C1F23] placeholder:text-[#8E9299]"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 md:justify-end">
          <button
            type="button"
            onClick={() => handleCreateNew()}
            className="flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md border border-[#1061E3] bg-[#1061E3] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
          >
            <Plus aria-hidden="true" className="size-4" />
            New Proposal
          </button>
          <button
            type="button"
            onClick={handleCreateWebsiteProposal}
            className="flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md border border-[#1061E3] bg-white px-4 py-2 text-sm font-semibold text-[#1061E3] transition-colors hover:bg-blue-50"
          >
            <Plus aria-hidden="true" className="size-4" />
            New Website Proposal
          </button>
        </div>
      </header>
      {websiteProposalError && (
        <p role="alert" className="m-0 border-b border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 md:px-6">
          {websiteProposalError}
        </p>
      )}
      
      <div className="flex-grow overflow-auto p-6 bg-gray-50">
        <div className="max-w-6xl mx-auto space-y-4">
          <h2 className="text-xl font-bold text-[#1C1F23] mb-6">Recent Proposals</h2>
          
          <div className="bg-white border text-left border-[#E2E4E9] rounded-lg shadow-sm overflow-x-auto">
            <table className="w-full border-collapse min-w-[900px]">
              <thead className="sticky top-0 z-10 shadow-sm select-none">
                <tr className="bg-[#F9FAFB] border-b border-[#E2E4E9]">
                  <th 
                    onClick={() => handleSort('title')}
                    className="py-3 px-4 sticky top-0 bg-[#F9FAFB] z-10 text-xs font-semibold text-[#8E9299] uppercase tracking-wide cursor-pointer hover:bg-[#F0F2F5] transition-colors group/th"
                  >
                    <div className="flex items-center gap-1">
                      <span>Title</span>
                      {renderSortIcon('title')}
                    </div>
                  </th>
                  <th 
                    onClick={() => handleSort('company')}
                    className="py-3 px-4 sticky top-0 bg-[#F9FAFB] z-10 text-xs font-semibold text-[#8E9299] uppercase tracking-wide cursor-pointer hover:bg-[#F0F2F5] transition-colors group/th"
                  >
                    <div className="flex items-center gap-1">
                      <span>Company</span>
                      {renderSortIcon('company')}
                    </div>
                  </th>
                  <th 
                    onClick={() => handleSort('date')}
                    className="py-3 px-4 sticky top-0 bg-[#F9FAFB] z-10 text-xs font-semibold text-[#8E9299] uppercase tracking-wide cursor-pointer hover:bg-[#F0F2F5] transition-colors group/th"
                  >
                    <div className="flex items-center gap-1">
                      <span>Date</span>
                      {renderSortIcon('date')}
                    </div>
                  </th>
                  <th 
                    onClick={() => handleSort('total')}
                    className="py-3 px-4 sticky top-0 bg-[#F9FAFB] z-10 text-xs font-semibold text-[#8E9299] uppercase tracking-wide cursor-pointer hover:bg-[#F0F2F5] transition-colors group/th"
                  >
                    <div className="flex items-center gap-1">
                      <span>Total Amount</span>
                      {renderSortIcon('total')}
                    </div>
                  </th>
                  <th 
                    onClick={() => handleSort('status')}
                    className="py-3 px-4 sticky top-0 bg-[#F9FAFB] z-10 text-xs font-semibold text-[#8E9299] uppercase tracking-wide cursor-pointer hover:bg-[#F0F2F5] transition-colors group/th"
                  >
                    <div className="flex items-center gap-1">
                      <span>Status</span>
                      {renderSortIcon('status')}
                    </div>
                  </th>
                  <th className="py-3 px-4 w-12 sticky top-0 bg-[#F9FAFB] z-10 border-b border-[#E2E4E9]"></th>
                </tr>
              </thead>
              <tbody>
                {filteredProposals.map(proposal => {
                  const comp = companies.find(c => c.id === proposal.companyId);
                  const total = calculateSubtotal(proposal.items);
                  return (
                    <tr 
                      key={proposal.id} 
                      className="border-b border-[#F0F2F5] hover:bg-gray-50 cursor-pointer transition-colors"
                      onClick={() => {
                        setWebsiteAddOnError('');
                        setCurrentDoc(prepareProposalForEditing(proposal));
                        setActiveView('edit');
                      }}
                    >
                      <td className="py-3 px-4 text-sm font-semibold text-[#1C1F23] flex items-center gap-2">
                        <FileText className="w-4 h-4 text-[#8E9299]" />
                        {proposal.title}
                      </td>
                      <td className="py-3 px-4 text-sm text-[#4A4D53]">{comp?.name || '-'}</td>
                      <td className="py-3 px-4 text-sm text-[#4A4D53]">
                        {new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' }).format(new Date(proposal.date))}
                      </td>
                      <td className="py-3 px-4 text-sm font-semibold text-[#4A4D53]">
                        ${total.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}
                      </td>
                      <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
                        <select
                          value={proposal.status}
                          onChange={async (e) => {
                            const newStatus = e.target.value as Proposal['status'];
                            setProposals(prev => prev.map(p => p.id === proposal.id ? { ...p, status: newStatus } : p));
                            try {
                              await updateProposal(proposal.id, { status: newStatus });
                              if (proposal.dealId) {
                                if (newStatus === 'Accepted') {
                                  await updateDeal(proposal.dealId, { status: 'WON' });
                                } else if (newStatus === 'Declined') {
                                  await updateDeal(proposal.dealId, { status: 'LOST' });
                                }
                              }
                            } catch (err) {
                              console.error('Failed to update proposal status inline', err);
                            }
                          }}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold uppercase border border-transparent outline-none cursor-pointer focus:ring-1 focus:ring-[#1061E3] ${
                            proposal.status === 'Draft' ? 'bg-gray-100 text-gray-700 border-gray-200' :
                            proposal.status === 'Sent' ? 'bg-blue-100 text-blue-700 border-blue-200' :
                            proposal.status === 'Accepted' ? 'bg-green-100 text-green-700 border-green-200' :
                            'bg-red-100 text-red-700 border-red-200'
                          }`}
                        >
                          <option value="Draft">Draft</option>
                          <option value="Sent">Sent</option>
                          <option value="Accepted">Accepted</option>
                          <option value="Declined">Declined</option>
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button 
                          onClick={async (e) => {
                            e.stopPropagation();
                            if(confirm('Are you sure you want to delete this proposal?')) {
                              setProposals(prev => prev.filter(p => p.id !== proposal.id));
                              try {
                                await deleteProposal(proposal.id);
                              } catch (err) {
                                console.error('Failed to delete proposal', err);
                              }
                            }
                          }}
                          className="p-1.5 text-[#8E9299] hover:text-[#D32F2F] hover:bg-[#FEE2E2] rounded transition-colors"
                          title="Delete Proposal"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  )
                })}
                {filteredProposals.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 px-4 text-center text-[#8E9299] text-sm">
                      No proposals found. Click &quot;New Proposal&quot; to create one.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
