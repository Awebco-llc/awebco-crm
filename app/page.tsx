'use client';

import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { 
  Search, Plus, ChevronDown, ChevronUp, ChevronsUpDown, X, Mail, GripVertical, Bell,
  Users, Building2, Handshake, Package, Calculator, Globe, Palette,
  LineChart, MapPin, MousePointerClick, Share2, Ticket as TicketIcon, Settings as SettingsIcon, LayoutList,
  FolderOpen, UserCircle, Receipt, LogOut, MessageSquare, Pencil, Trash2, Upload, Menu, Rocket, Download, Copy, Check
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import WorkspaceProjectView from '@/components/WorkspaceProjectView';

import InboxView from '@/components/InboxView';
import SettingsView from '@/components/SettingsView';
import CompaniesView from '@/components/CompaniesView';
import DealsView from '@/components/DealsView';
import ProposalsView from '@/components/ProposalsView';
import ProductsServicesView from '@/components/ProductsServicesView';
import WebsiteCalculatorView from '@/components/WebsiteCalculatorView';
import EmailModal from '@/components/EmailModal';
import MyTasksView from '@/components/MyTasksView';
import ProfileView from '@/components/ProfileView';
import FilesView from '@/components/FilesView';
import ImportModal from '@/components/ImportModal';
import ContactTimelinePane from '@/components/ContactTimelinePane';
import { AssigneeDropdown, TeamMember, Company, CompanyDropdown, Contact, Status, ProductService, Proposal, Deal, ContactGroup, ContactActivity, Ticket } from '@/components/Shared';
import { createContact, subscribeCompanies, subscribeContacts, subscribeUsers, updateContact, subscribeProducts, subscribeProposals, subscribeDeals, subscribeContactGroups, createContactGroup, updateContactGroup, deleteContact, deleteContactGroup, updateTeamMember, subscribeMessages, createMessage, subscribeActivities, createActivity, deleteActivity, subscribeTickets } from '@/lib/crmStore';
import { useAuth } from '@/hooks/AuthContext';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { getAuthClient } from '@/lib/firebase';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  DragOverEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useDroppable } from '@dnd-kit/core';

const INITIAL_CONTACTS: Contact[] = [];

const NAV_ITEMS_MAIN = [
  { name: 'My Tasks', icon: LayoutList },
  { name: 'Inbox', icon: MessageSquare }
];

const NAV_ITEMS_CRM = [
  { name: 'Contacts', icon: Users },
  { name: 'Companies', icon: Building2 },
  { name: 'Deals / Sales', icon: Handshake },
  { name: 'Proposals', icon: Receipt },
  { name: 'Price Catalog', icon: Package },
  { name: 'Website Calculator', icon: Calculator },
  { name: 'Files', icon: FolderOpen }
];
const CRM_NAV_NAMES = NAV_ITEMS_CRM.map(item => item.name);
const NAV_ITEMS_WORKSPACE = [
  { name: 'Awebco', icon: Rocket },
  { name: 'Support Tickets', icon: TicketIcon },
  { name: 'Websites', icon: Globe },
  { name: 'Design & Print', icon: Palette },
  { name: 'SEO', icon: LineChart },
  { name: 'Local Listings', icon: MapPin },
  { name: 'Google Ads', icon: MousePointerClick },
  { name: 'Social Media', icon: Share2 },
  { name: 'Email Marketing', icon: Mail }
];
const WORKSPACE_NAV_NAMES = NAV_ITEMS_WORKSPACE.map(item => item.name);
const NAV_ITEMS_SETTINGS = [
  { name: 'Settings', icon: SettingsIcon },
  { name: 'Profile', icon: UserCircle }
];

interface AppNotification {
  id: string;
  recipientId: string;
  actorName: string;
  sourceLabel: string;
  sourceTitle: string;
  preview: string;
  createdAt: string;
  read: boolean;
  type?: 'mention' | 'message';
  workspace?: string;
  rowId?: string;
}

interface WorkspaceOpenRequest {
  navName: string;
  rowId: string;
  requestId: number;
  originNav?: string;
}

type WorkspaceBoardMemberships = Record<string, string[]>;

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseTaskLink(text: string) {
  const match = text.match(/\(task:([^:]+):([^)]+)\)/);
  if (match) {
    return {
      workspace: match[1],
      taskId: match[2],
      cleanText: text.replace(/\(task:[^:]+:[^)]+\)/, '').trim()
    };
  }
  return null;
}

function createInitialBoardMemberships(teamMembers: TeamMember[]): WorkspaceBoardMemberships {
  const defaultMemberIds = teamMembers
    .filter(member => member.role === 'master_admin' || member.role === 'admin')
    .map(member => member.id);

  return NAV_ITEMS_WORKSPACE.reduce((memberships, item) => {
    memberships[item.name] = defaultMemberIds;
    return memberships;
  }, {} as WorkspaceBoardMemberships);
}

function EditableCell({ value, onSave, renderValue }: { value: string, onSave: (val: string) => void, renderValue?: (val: string) => React.ReactNode }) {
  const [isEditing, setIsEditing] = useState(false);
  const [tempValue, setTempValue] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setTempValue(value);
  }, [value]);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    e.stopPropagation();
    if (e.key === 'Enter') {
      setIsEditing(false);
      if (tempValue !== value) {
        onSave(tempValue);
      }
    } else if (e.key === 'Escape') {
      setTempValue(value);
      setIsEditing(false);
    }
  };

  const handleBlur = () => {
    setIsEditing(false);
    if (tempValue !== value) {
      onSave(tempValue);
    }
  };

  if (isEditing) {
    return (
      <div 
        className="w-full h-full flex items-center" 
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
      >
        <input
          ref={inputRef}
          type="text"
          value={tempValue || ''}
          onChange={(e) => setTempValue(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={handleBlur}
          className="w-full px-1.5 py-0.5 text-[13px] border border-[#1061E3] rounded outline-none bg-white text-[#1C1F23] focus:ring-1 focus:ring-[#1061E3] font-medium"
        />
      </div>
    );
  }

  return (
    <div 
      className="min-h-[20px] truncate hover:bg-gray-100/80 rounded px-1 -mx-1 transition-colors cursor-text" 
      title={value ? `${value} (Click to edit)` : 'Click to edit'}
      onClick={(e) => {
        e.stopPropagation();
        setIsEditing(true);
      }}
    >
      {renderValue ? renderValue(value) : (value || '-')}
    </div>
  );
}

function SortableRow({ 
  contact, 
  onClick, 
  onUpdate, 
  teamMembers, 
  companies, 
  onDelete,
  isSelected,
  onToggleSelect
}: { 
  contact: Contact; 
  onClick: () => void; 
  onUpdate: (id: string, field: keyof Contact, value: any) => void; 
  teamMembers: TeamMember[], 
  companies: Company[], 
  onDelete: (id: string) => void;
  isSelected: boolean;
  onToggleSelect: (id: string) => void;
}) {
  const [emailCopied, setEmailCopied] = useState(false);
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: contact.id, data: { type: 'contact', contact } });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
    position: 'relative' as const,
    zIndex: isDragging ? 1 : 0,
  };

  return (
    <tr
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={onClick}
      className="hover:bg-gray-50 transition-colors cursor-pointer bg-white"
    >
      <td className="px-4 py-3 text-[13px] border-b border-[#F0F2F5] w-10" onClick={(e) => e.stopPropagation()}>
        <input
          type="checkbox"
          checked={isSelected}
          onChange={() => onToggleSelect(contact.id)}
          className="rounded border-[#C8CDD5] text-[#1061E3] focus:ring-[#1061E3] cursor-pointer w-4 h-4"
        />
      </td>
      <td className="px-4 py-3 text-[13px] border-b border-[#F0F2F5] w-10">
        <div data-drag-handle className="text-[#8E9299] hover:text-[#1C1F23] cursor-grab active:cursor-grabbing">
          <GripVertical className="w-4 h-4" />
        </div>
      </td>
      <td className="px-4 py-3 text-[13px] border-b border-[#F0F2F5]">
        <EditableCell value={contact.firstName} onSave={v => onUpdate(contact.id, 'firstName', v)} renderValue={v => <strong>{v}</strong>} />
      </td>
      <td className="px-4 py-3 text-[13px] border-b border-[#F0F2F5]">
        <EditableCell value={contact.lastName} onSave={v => onUpdate(contact.id, 'lastName', v)} renderValue={v => <strong>{v}</strong>} />
      </td>
      <td className="px-4 py-3 text-[13px] border-b border-[#F0F2F5]">
        <EditableCell value={contact.title} onSave={v => onUpdate(contact.id, 'title', v)} />
      </td>
      <td className="px-4 py-3 text-[13px] border-b border-[#F0F2F5]">
        <EditableCell value={contact.phone} onSave={v => onUpdate(contact.id, 'phone', v)} />
      </td>
      <td className="px-4 py-3 text-[13px] border-b border-[#F0F2F5]">
        <CompanyDropdown value={contact.companyId} onSave={v => onUpdate(contact.id, 'companyId', v)} companies={companies} />
      </td>

      <td className="px-4 py-3 text-[13px] border-b border-[#F0F2F5]" onClick={e => e.stopPropagation()}>
        <div className="flex items-center gap-2 min-w-[140px]">
          <AssigneeDropdown
            value={contact.assignedToId || ''}
            onSave={value => onUpdate(contact.id, 'assignedToId', value)}
            teamMembers={teamMembers}
          />
          <span className="truncate text-[#4A4D53]">
            {teamMembers.find(member => member.id === contact.assignedToId)?.name || 'Unassigned'}
          </span>
        </div>
      </td>

      <td className="px-4 py-3 text-[13px] border-b border-[#F0F2F5]">
        <div className="flex items-center justify-between group">
          <EditableCell value={contact.email} onSave={v => onUpdate(contact.id, 'email', v)} />
          <button
            onClick={async (e) => {
              e.stopPropagation();
              if (!contact.email) return;
              await navigator.clipboard.writeText(contact.email);
              setEmailCopied(true);
              window.setTimeout(() => setEmailCopied(false), 1500);
            }}
            className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 text-[#8E9299] hover:text-[#1061E3] transition-all disabled:cursor-not-allowed disabled:opacity-0"
            title={emailCopied ? 'Email copied' : 'Copy email'}
            aria-label={emailCopied ? `Copied ${contact.email}` : `Copy ${contact.email || 'email'}`}
            disabled={!contact.email}
          >
            {emailCopied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
          </button>
        </div>
      </td>

      <td className="px-4 py-3 text-[13px] border-b border-[#F0F2F5] text-right w-12">
        <button
          onClick={(e) => { e.stopPropagation(); onDelete(contact.id); }}
          className="p-1.5 text-[#8E9299] hover:text-[#D32F2F] hover:bg-[#FEE2E2] rounded transition-colors opacity-0 group-hover:opacity-100 focus:opacity-100"
          title="Delete Contact"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </td>
    </tr>
  );
}

function SortableGroupSection({ 
  group, 
  onImport, 
  onEdit, 
  onDelete, 
  onRowClick, 
  onUpdateContact, 
  onDeleteContact,
  teamMembers,
  companies,
  editingGroupId,
  editingGroupName,
  editingGroupColor,
  setEditingGroupName,
  setEditingGroupColor,
  handleSaveContactGroup,
  isCollapsed,
  onToggleCollapse,
  sortConfig,
  onSort,
  selectedContactIds,
  onToggleSelectContact,
  onToggleSelectGroupContacts
}: { 
  group: ContactGroup & { contacts: Contact[] }; 
  onImport: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onRowClick: (c: Contact) => void;
  onUpdateContact: (id: string, field: keyof Contact, value: any) => void;
  onDeleteContact: (id: string) => void;
  teamMembers: TeamMember[];
  companies: Company[];
  editingGroupId: string | null;
  editingGroupName: string;
  editingGroupColor: string;
  setEditingGroupName: (v: string) => void;
  setEditingGroupColor: (v: string) => void;
  handleSaveContactGroup: (id: string) => void;
  isCollapsed: boolean;
  onToggleCollapse: (id: string) => void;
  sortConfig: { column: string; direction: 'asc' | 'desc' } | null;
  onSort: (column: string) => void;
  selectedContactIds: Set<string>;
  onToggleSelectContact: (id: string) => void;
  onToggleSelectGroupContacts: (contactIds: string[], checked: boolean) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ 
    id: group.id,
    data: { type: 'group', group }
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.3 : 1,
  };

  const colors = ['#D32F2F', '#10B981', '#1061E3', '#8B5CF6', '#F59E0B', '#0D9488', '#1C1F23', '#D1D5DB'];

  return (
    <div ref={setNodeRef} style={style} className="mb-8">
      <div className="flex items-center gap-2 py-3 mt-2 group relative">
        <div data-drag-handle {...attributes} {...listeners} className="cursor-grab active:cursor-grabbing p-1 text-[#8E9299] hover:text-[#1C1F23] opacity-0 group-hover:opacity-100 transition-opacity">
          <GripVertical className="w-4 h-4" />
        </div>
        <button 
          onClick={() => onToggleCollapse(group.id)}
          className="p-1 hover:bg-gray-100 rounded transition-colors"
        >
          <ChevronDown className={`w-4 h-4 text-[#666] transition-transform ${isCollapsed ? '-rotate-90' : ''}`} />
        </button>
        {editingGroupId === group.id ? (
          <div className="flex items-center gap-3 flex-wrap">
            <input
              autoFocus
              type="text"
              value={editingGroupName}
              onChange={(e) => setEditingGroupName(e.target.value)}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Enter') handleSaveContactGroup(group.id);
                if (e.key === 'Escape') onEdit();
              }}
              className="font-bold text-[15px] uppercase tracking-wide px-2 py-1 border border-[#1061E3] rounded outline-none focus:ring-1 focus:ring-[#1061E3] w-48 bg-white text-[#1C1F23]"
            />
            <div className="flex items-center gap-1.5 px-2 py-1 bg-white border border-[#E2E4E9] rounded-md shadow-sm">
              {colors.map(c => (
                <button
                  key={c}
                  onClick={() => setEditingGroupColor(c)}
                  className={`w-5 h-5 rounded-full border-2 transition-all ${editingGroupColor === c ? 'border-[#1C1F23] scale-110 shadow-sm' : 'border-transparent hover:scale-105'}`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
            <button 
              onClick={() => handleSaveContactGroup(group.id)}
              className="px-3 py-1 bg-[#1061E3] text-white text-xs font-bold rounded hover:bg-blue-700 transition-colors"
            >
              Save
            </button>
          </div>
        ) : (
          <>
            <span 
              className="font-bold text-[15px] uppercase tracking-wide cursor-pointer hover:opacity-80" 
              style={{ color: group.color }}
              onClick={onEdit}
            >
              {group.name}
            </span>
            <span className="text-[#8E9299] text-[13px]">({group.contacts.length})</span>
            <button 
              className="opacity-0 group-hover:opacity-100 p-1 text-[#8E9299] hover:text-[#1061E3] transition-colors ml-1"
              onClick={onImport}
              title="Import to this group"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
            <button 
              className="opacity-0 group-hover:opacity-100 p-1 text-[#8E9299] hover:text-[#1061E3] transition-colors ml-1"
              onClick={onEdit}
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button 
              className="opacity-0 group-hover:opacity-100 p-1 text-[#8E9299] hover:text-[#D32F2F] transition-colors ml-1"
              onClick={onDelete}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </>
        )}
      </div>
      {!isCollapsed && (
        <DroppableTable 
          id={group.id} 
          contacts={group.contacts} 
          onRowClick={onRowClick} 
          onUpdateContact={onUpdateContact} 
          teamMembers={teamMembers} 
          companies={companies} 
          onDeleteContact={onDeleteContact} 
          sortConfig={sortConfig}
          onSort={onSort}
          selectedContactIds={selectedContactIds}
          onToggleSelectContact={onToggleSelectContact}
          onToggleSelectGroupContacts={onToggleSelectGroupContacts}
        />
      )}
    </div>
  );
}

function DroppableTable({ 
  id, 
  contacts, 
  onRowClick, 
  onUpdateContact, 
  teamMembers, 
  companies, 
  onDeleteContact,
  sortConfig,
  onSort,
  selectedContactIds,
  onToggleSelectContact,
  onToggleSelectGroupContacts
}: { 
  id: string; 
  contacts: Contact[]; 
  onRowClick: (c: Contact) => void; 
  onUpdateContact: (id: string, field: keyof Contact, value: any) => void; 
  teamMembers: TeamMember[], 
  companies: Company[], 
  onDeleteContact: (id: string) => void;
  sortConfig: { column: string; direction: 'asc' | 'desc' } | null;
  onSort: (column: string) => void;
  selectedContactIds: Set<string>;
  onToggleSelectContact: (id: string) => void;
  onToggleSelectGroupContacts: (contactIds: string[], checked: boolean) => void;
}) {
  const { setNodeRef } = useDroppable({ id });

  const renderSortIcon = (column: string) => {
    if (sortConfig?.column === column) {
      return sortConfig.direction === 'asc'
        ? <ChevronUp className="w-3.5 h-3.5 text-[#1061E3] shrink-0" />
        : <ChevronDown className="w-3.5 h-3.5 text-[#1061E3] shrink-0" />;
    }
    return <ChevronsUpDown className="w-3.5 h-3.5 text-[#C8CDD5] shrink-0 opacity-0 group-hover/th:opacity-100 transition-opacity" />;
  };

  return (
    <SortableContext id={id} items={contacts.map(c => c.id)} strategy={verticalListSortingStrategy}>
      <div className="overflow-x-auto w-full bg-white rounded-lg shadow-[0_1px_3px_rgba(0,0,0,0.05)] border border-[#E2E4E9]">
        <table className="w-full border-collapse text-left min-w-[1160px]" style={{ minWidth: '1160px' }}>
        <thead className="sticky top-0 z-10 shadow-sm select-none">
          <tr>
            <th className="w-10 sticky top-0 bg-[#F9FAFB] z-10 px-4 py-3 border-b border-[#E2E4E9]">
              <input
                type="checkbox"
                checked={contacts.length > 0 && contacts.every(c => selectedContactIds.has(c.id))}
                onChange={(e) => {
                  const contactIds = contacts.map(c => c.id);
                  onToggleSelectGroupContacts(contactIds, e.target.checked);
                }}
                className="rounded border-[#C8CDD5] text-[#1061E3] focus:ring-[#1061E3] cursor-pointer w-4 h-4"
              />
            </th>
            <th className="w-10 sticky top-0 bg-[#F9FAFB] z-10 px-4 py-3 border-b border-[#E2E4E9]"></th>
            <th 
              onClick={() => onSort('firstName')}
              className="w-[120px] sticky top-0 bg-[#F9FAFB] z-10 px-4 py-3 text-xs font-semibold text-[#8E9299] border-b border-[#E2E4E9] cursor-pointer hover:bg-[#F0F2F5] transition-colors group/th"
            >
              <div className="flex items-center gap-1">
                <span>FIRST NAME</span>
                {renderSortIcon('firstName')}
              </div>
            </th>
            <th 
              onClick={() => onSort('lastName')}
              className="w-[120px] sticky top-0 bg-[#F9FAFB] z-10 px-4 py-3 text-xs font-semibold text-[#8E9299] border-b border-[#E2E4E9] cursor-pointer hover:bg-[#F0F2F5] transition-colors group/th"
            >
              <div className="flex items-center gap-1">
                <span>LAST NAME</span>
                {renderSortIcon('lastName')}
              </div>
            </th>
            <th 
              onClick={() => onSort('title')}
              className="sticky top-0 bg-[#F9FAFB] z-10 px-4 py-3 text-xs font-semibold text-[#8E9299] border-b border-[#E2E4E9] cursor-pointer hover:bg-[#F0F2F5] transition-colors group/th"
            >
              <div className="flex items-center gap-1">
                <span>TITLE</span>
                {renderSortIcon('title')}
              </div>
            </th>
            <th 
              onClick={() => onSort('phone')}
              className="sticky top-0 bg-[#F9FAFB] z-10 px-4 py-3 text-xs font-semibold text-[#8E9299] border-b border-[#E2E4E9] cursor-pointer hover:bg-[#F0F2F5] transition-colors group/th"
            >
              <div className="flex items-center gap-1">
                <span>PHONE</span>
                {renderSortIcon('phone')}
              </div>
            </th>
            <th 
              onClick={() => onSort('companyId')}
              className="sticky top-0 bg-[#F9FAFB] z-10 px-4 py-3 text-xs font-semibold text-[#8E9299] border-b border-[#E2E4E9] cursor-pointer hover:bg-[#F0F2F5] transition-colors group/th"
            >
              <div className="flex items-center gap-1">
                <span>COMPANY</span>
                {renderSortIcon('companyId')}
              </div>
            </th>

            <th
              onClick={() => onSort('assignedToId')}
              className="sticky top-0 bg-[#F9FAFB] z-10 px-4 py-3 text-xs font-semibold text-[#8E9299] border-b border-[#E2E4E9] cursor-pointer hover:bg-[#F0F2F5] transition-colors group/th"
            >
              <div className="flex items-center gap-1">
                <span>ASSIGNED STAFF</span>
                {renderSortIcon('assignedToId')}
              </div>
            </th>

            <th 
              onClick={() => onSort('email')}
              className="sticky top-0 bg-[#F9FAFB] z-10 px-4 py-3 text-xs font-semibold text-[#8E9299] border-b border-[#E2E4E9] cursor-pointer hover:bg-[#F0F2F5] transition-colors group/th"
            >
              <div className="flex items-center gap-1">
                <span>EMAIL</span>
                {renderSortIcon('email')}
              </div>
            </th>

            <th className="w-12 sticky top-0 bg-[#F9FAFB] z-10 px-4 py-3 border-b border-[#E2E4E9]"></th>
          </tr>
        </thead>
        <tbody ref={setNodeRef} className="min-h-[50px]">
          {contacts.length === 0 ? (
            <tr>
              <td colSpan={10} className="px-4 py-8 text-center text-[#8E9299] text-sm">No contacts found. Drop here to add.</td>
            </tr>
          ) : contacts.map(contact => (
            <SortableRow 
              key={contact.id} 
              contact={contact} 
              onClick={() => onRowClick(contact)} 
              onUpdate={onUpdateContact} 
              teamMembers={teamMembers} 
              companies={companies} 
              onDelete={onDeleteContact} 
              isSelected={selectedContactIds.has(contact.id)}
              onToggleSelect={onToggleSelectContact}
            />
          ))}
        </tbody>
        </table>
      </div>
    </SortableContext>
  );
}


export default function Page() {
  const { user, profile, loading: authLoading, logout: firebaseLogout } = useAuth();
  const [authError, setAuthError] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [boardMemberships, setBoardMemberships] = useState<WorkspaceBoardMemberships>({});
  const [companies, setCompanies] = useState<Company[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [contactGroups, setContactGroups] = useState<ContactGroup[]>([]);
  const [products, setProducts] = useState<ProductService[]>([]);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [supportTickets, setSupportTickets] = useState<Ticket[]>([]);
  const notStartedSupportTicketsCount = useMemo(() => {
    return supportTickets.filter(t => {
      if (t.status !== 'Not Started') return false;
      if (t.parentId) return false;
      if (t.companyId) {
        const company = companies.find(c => c.id === t.companyId);
        if (company && company.support === false) return false;
      }
      return true;
    }).length;
  }, [supportTickets, companies]);
  const [dpTickets, setDpTickets] = useState<Ticket[]>([]);
  const notStartedDpTicketsCount = useMemo(() => {
    return dpTickets.filter(t => {
      if (t.status !== 'Not Started') return false;
      if (t.parentId) return false;
      if (t.companyId) {
        const company = companies.find(c => c.id === t.companyId);
        if (company && company.dp === false) return false;
      }
      return true;
    }).length;
  }, [dpTickets, companies]);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeNav, setActiveNav] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('activeNav') || 'My Tasks';
    }
    return 'My Tasks';
  });
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const handleNavClick = (nav: string) => {
    setActiveNav(nav);
    setWorkspaceOpenRequest(null);
    setIsSidebarOpen(false);
  };

  const [useFullScreenUnifiedTicketView, setUseFullScreenUnifiedTicketView] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('useFullScreenUnifiedTicketView') === 'true';
    }
    return false;
  });

  const [allowDeletingRows, setAllowDeletingRows] = useState(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('allowDeletingRows');
      return stored !== null ? stored === 'true' : true;
    }
    return true;
  });

  const [allowDeletingGroups, setAllowDeletingGroups] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('allowDeletingGroups') === 'true';
    }
    return false;
  });

  const [allowDeletingColumns, setAllowDeletingColumns] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('allowDeletingColumns') === 'true';
    }
    return false;
  });

  useEffect(() => {
    localStorage.setItem('activeNav', activeNav);
  }, [activeNav]);

  useEffect(() => {
    // 1. Bootstrap notifications check & cron loop
    fetch('/api/notifications/cron', { method: 'POST' }).catch(err => {
      console.error('Failed to trigger background notifications cron job:', err);
    });

    // 2. Parse URL parameters for automatic navigation routing
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('awebco_tasks_view_mode');
      sessionStorage.removeItem('awebco_tasks_active_tab');
      sessionStorage.removeItem('awebco_tasks_expanded_sections');

      const urlParams = new URLSearchParams(window.location.search);
      const navParam = urlParams.get('nav');
      if (navParam) {
        const decodedNav = decodeURIComponent(navParam);
        const allNavs = [
          ...NAV_ITEMS_MAIN.map(item => item.name),
          ...CRM_NAV_NAMES,
          ...WORKSPACE_NAV_NAMES,
          ...NAV_ITEMS_SETTINGS.map(item => item.name),
        ];
        if (allNavs.includes(decodedNav)) {
          setTimeout(() => {
            setActiveNav(decodedNav);
          }, 0);
          
          urlParams.delete('nav');
          const newSearch = urlParams.toString();
          const cleanUrl = window.location.pathname + (newSearch ? `?${newSearch}` : '');
          window.history.replaceState(null, '', cleanUrl);
        }
      }
    }
  }, []);

  const [navFilter, setNavFilter] = useState<'All' | 'CRM' | 'Workspace'>('All');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importTargetGroupId, setImportTargetGroupId] = useState('');
  const [editingContactId, setEditingContactId] = useState<string | null>(null);
  const [activities, setActivities] = useState<ContactActivity[]>([]);
  const [emailingContact, setEmailingContact] = useState<Contact | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [selectedContactIds, setSelectedContactIds] = useState<Set<string>>(new Set());
  const selectedCount = useMemo(() => {
    return contacts.filter(c => selectedContactIds.has(c.id)).length;
  }, [contacts, selectedContactIds]);
  const [dataError, setDataError] = useState<string>('');

  const handleToggleSelectContact = useCallback((id: string) => {
    setSelectedContactIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const handleToggleSelectGroupContacts = useCallback((contactIds: string[], checked: boolean) => {
    setSelectedContactIds(prev => {
      const next = new Set(prev);
      if (checked) {
        contactIds.forEach(id => next.add(id));
      } else {
        contactIds.forEach(id => next.delete(id));
      }
      return next;
    });
  }, []);

  const handleExportSelectedContacts = () => {
    if (selectedCount === 0) return;
    
    const selectedContacts = contacts.filter(c => selectedContactIds.has(c.id));
    
    const csvHeaders = ['First Name', 'Last Name', 'Title', 'Phone', 'Company', 'Assigned Staff', 'Email', 'Status', 'Group'];
    
    const csvRows = selectedContacts.map(c => {
      const companyName = companies.find(comp => comp.id === c.companyId)?.name || '';
      const groupName = contactGroups.find(g => g.id === c.groupId)?.name || '';
      return [
        c.firstName || '',
        c.lastName || '',
        c.title || '',
        c.phone || '',
        companyName,
        teamMembers.find(member => member.id === c.assignedToId)?.name || '',
        c.email || '',
        c.status || '',
        groupName
      ];
    });
    
    const escapeCsvCell = (cell: any) => {
      if (cell === null || cell === undefined) return '';
      const str = String(cell);
      if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };
    
    const csvContent = [
      csvHeaders.map(escapeCsvCell).join(','),
      ...csvRows.map(row => row.map(escapeCsvCell).join(','))
    ].join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'Selected_Contacts.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  useEffect(() => {
    if (!editingContactId) return;
    const unsubActivities = subscribeActivities(editingContactId, setActivities, (e: any) => {
      console.error('Firestore activities subscribe failed', e);
      alert(`Firestore Activity sync failed: ${e.message || e}`);
    });
    return () => {
      unsubActivities();
    };
  }, [editingContactId]);

  useEffect(() => {
    const unsubCompanies = subscribeCompanies(setCompanies, (e) => {
      console.error('Firestore companies subscribe failed', e);
      setDataError('Could not load companies from Firestore.');
    });
    const unsubContacts = subscribeContacts(setContacts, (e) => {
      console.error('Firestore contacts subscribe failed', e);
      setDataError('Could not load contacts from Firestore.');
    });
    const unsubUsers = subscribeUsers(setTeamMembers, (e) => {
      console.error('Firestore users subscribe failed', e);
      setDataError('Could not load team members from Firestore.');
    });
    const unsubProducts = subscribeProducts(setProducts, (e) => {
      console.error('Firestore products subscribe failed', e);
      setDataError('Could not load products from Firestore.');
    });
    const unsubProposals = subscribeProposals(setProposals, (e) => {
      console.error('Firestore proposals subscribe failed', e);
      setDataError('Could not load proposals from Firestore.');
    });
    const unsubDeals = subscribeDeals(setDeals, (e) => {
      console.error('Firestore deals subscribe failed', e);
      setDataError('Could not load deals from Firestore.');
    });
    const unsubMessages = subscribeMessages(setChatMessages, (e) => {
      console.error('Firestore messages subscribe failed', e);
      setDataError('Could not load chat messages from Firestore.');
    });
    const unsubContactGroups = subscribeContactGroups((groups) => {
      setContactGroups(groups);
      // Auto-initialize order for groups that don't have it
      groups.forEach(async (group, index) => {
        if (group.order === undefined) {
          try {
            await updateContactGroup(group.id, { order: index });
          } catch (err) {
            console.error('Failed to set group order', err);
          }
        }
      });
    }, (e) => {
      console.error('Firestore contact groups subscribe failed', e);
      setDataError('Could not load contact groups from Firestore.');
    });
    const unsubSupportTickets = subscribeTickets('Support Tickets', setSupportTickets, (e) => {
      console.error('Firestore support tickets subscribe failed', e);
      setDataError('Could not load support tickets from Firestore.');
    });
    const unsubDpTickets = subscribeTickets('Design & Print', setDpTickets, (e) => {
      console.error('Firestore design & print tickets subscribe failed', e);
      setDataError('Could not load design & print tickets from Firestore.');
    });
    return () => {
      unsubCompanies();
      unsubContacts();
      unsubUsers();
      unsubProducts();
      unsubProposals();
      unsubDeals();
      unsubMessages();
      unsubContactGroups();
      unsubSupportTickets();
      unsubDpTickets();
    };
  }, []);

  // Self-healing contact group name typo fix (lEADS to Leads)
  useEffect(() => {
    contactGroups.forEach(group => {
      if (group.name === 'lEADS') {
        updateContactGroup(group.id, { name: 'Leads' }).catch(err => {
          console.error('Failed to auto-fix group typo lEADS -> Leads:', err);
        });
      }
    });
  }, [contactGroups]);

  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [workspaceOpenRequest, setWorkspaceOpenRequest] = useState<WorkspaceOpenRequest | null>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);

  const handleOpenTask = (navName: string, rowId: string) => {
    setWorkspaceOpenRequest({
      navName,
      rowId,
      requestId: Date.now(),
      originNav: activeNav,
    });
    setActiveNav(navName);
  };

  const handleCloseRow = () => {
    if (workspaceOpenRequest?.originNav) {
      setActiveNav(workspaceOpenRequest.originNav);
    }
    setWorkspaceOpenRequest(null);
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notificationsRef.current && !notificationsRef.current.contains(event.target as Node)) {
        setIsNotificationsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Request browser Notification permission on mount
  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        Notification.requestPermission().catch(console.error);
      }
    }
  }, []);

  // Listen to incoming messages for background/popup notification triggers
  const prevMessagesCountRef = useRef<number>(0);
  useEffect(() => {
    if (!profile) {
      prevMessagesCountRef.current = chatMessages.length;
      return;
    }

    // Trigger popup notifications on new messages
    if (chatMessages.length > prevMessagesCountRef.current) {
      const latestMessage = chatMessages[chatMessages.length - 1];
      if (
        latestMessage &&
        latestMessage.receiverId === profile.id &&
        !latestMessage.read
      ) {
        const sender = teamMembers.find((t) => t.id === latestMessage.senderId);
        const senderName = sender?.name || 'Someone';

        const parsed = parseTaskLink(latestMessage.text);
        const previewText = parsed ? parsed.cleanText : latestMessage.text;

        // Add to bell notifications list if not already present
        const notificationId = `msg-${latestMessage.id}`;
        setTimeout(() => {
          setNotifications(prev => {
            if (prev.some(n => n.id === notificationId)) return prev;
            return [
              {
                id: notificationId,
                recipientId: profile.id,
                actorName: senderName,
                sourceLabel: parsed ? parsed.workspace : 'Inbox',
                sourceTitle: parsed ? (parsed.workspace === 'Deals / Sales' ? 'Deal Notification' : 'Task Notification') : 'New Message',
                preview: previewText,
                createdAt: latestMessage.timestamp?.toDate?.()?.toISOString() || new Date().toISOString(),
                read: false,
                type: 'message' as const,
                workspace: parsed?.workspace,
                rowId: parsed?.taskId,
              },
              ...prev
            ];
          });
        }, 0);

        // Trigger browser push notification
        if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
          const notification = new Notification(`Notification from ${senderName}`, {
            body: previewText,
          });
          notification.onclick = () => {
            window.focus();
            if (parsed) {
              handleOpenTask(parsed.workspace, parsed.taskId);
            } else {
              setActiveNav('Inbox');
            }
          };
        }
      }
    }
    prevMessagesCountRef.current = chatMessages.length;
  }, [chatMessages, profile, teamMembers]);

  // Clear/read message notifications when Inbox is active
  useEffect(() => {
    if (activeNav === 'Inbox') {
      setTimeout(() => {
        setNotifications(prev =>
          prev.map(n => n.type === 'message' ? { ...n, read: true } : n)
        );
      }, 0);
    }
  }, [activeNav]);

  const login = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');

    try {
      await signInWithEmailAndPassword(getAuthClient(), loginEmail.trim(), loginPassword);
      setLoginPassword('');
    } catch (err: any) {
      console.error('Login failed', err);
      setAuthError('Invalid email or password.');
    }
  };

  const logout = () => {
    firebaseLogout();
  };

  const currentTeamMember = profile;
  const currentUserName = currentTeamMember?.name || 'You';
  const hasAllWorkspaceAccess = currentTeamMember?.role === 'master_admin' || currentTeamMember?.role === 'admin';
  const canManageBoardMembers = hasAllWorkspaceAccess;
  
  const hasWorkspaceBoardAccess = (boardName: string) => {
    if (!currentTeamMember) return false;
    if (hasAllWorkspaceAccess) return true;
    const allowed = currentTeamMember.permissions?.allowedWorkspaces;
    if (allowed) return allowed.includes(boardName);
    return currentTeamMember.role === 'staff';
  };

  const canViewCRM = () => {
    if (!currentTeamMember) return false;
    if (hasAllWorkspaceAccess) return true;
    if (currentTeamMember.permissions?.canViewCRM !== undefined) return currentTeamMember.permissions.canViewCRM;
    return currentTeamMember.role === 'staff';
  };
  
  const canAccessCRM = canViewCRM();

  const canDeleteRows = (() => {
    if (!currentTeamMember) return false;
    if (hasAllWorkspaceAccess) return true;
    if (currentTeamMember.permissions?.canDeleteRows !== undefined) return currentTeamMember.permissions.canDeleteRows;
    return allowDeletingRows;
  })();

  const canDeleteColumns = (() => {
    if (!currentTeamMember) return false;
    if (hasAllWorkspaceAccess) return allowDeletingColumns;
    if (currentTeamMember.permissions?.canDeleteColumns !== undefined) return currentTeamMember.permissions.canDeleteColumns;
    return allowDeletingColumns;
  })();

  const canDeleteGroups = (() => {
    if (!currentTeamMember) return false;
    if (hasAllWorkspaceAccess) return allowDeletingGroups;
    if (currentTeamMember.permissions?.canDeleteGroups !== undefined) return currentTeamMember.permissions.canDeleteGroups;
    return allowDeletingGroups;
  })();

  const visibleWorkspaceItems = NAV_ITEMS_WORKSPACE.filter(item => hasWorkspaceBoardAccess(item.name));
  const requestedWorkspaceBoardIsHidden = WORKSPACE_NAV_NAMES.includes(activeNav) && !hasWorkspaceBoardAccess(activeNav);
  const visibleNavFilter = !canAccessCRM && navFilter === 'CRM' ? 'Workspace' : navFilter;
  const activeContentNav = (!canAccessCRM && CRM_NAV_NAMES.includes(activeNav)) || requestedWorkspaceBoardIsHidden ? 'My Tasks' : activeNav;

  const userNotifications = currentTeamMember
    ? notifications.filter(notification => notification.recipientId === currentTeamMember.id)
    : [];

  const unreadNotificationCount = userNotifications.filter(notification => !notification.read).length;

  const unreadInboxCount = currentTeamMember
    ? chatMessages.filter(
        (m) => m.receiverId === currentTeamMember.id && m.read !== true
      ).length
    : 0;

  const createMentionNotifications = (
    text: string, 
    sourceLabel: string, 
    sourceTitle: string, 
    actorName: string, 
    actorId?: string,
    workspaceName?: string,
    rowId?: string
  ) => {
    const trimmedText = text.trim();
    if (!trimmedText) return;

    const mentionedMemberIds = teamMembers
      .filter(member => {
        const pattern = new RegExp(`@${escapeRegExp(member.name)}(?=\\s|$|[.,!?])`, 'i');
        return pattern.test(trimmedText);
      })
      .map(member => member.id)
      .filter(memberId => memberId !== actorId);

    if (mentionedMemberIds.length === 0) return;

    const uniqueMentionedMemberIds = [...new Set(mentionedMemberIds)];
    const preview = trimmedText.length > 120 ? `${trimmedText.slice(0, 117)}...` : trimmedText;

    // Send a real-time chat message to each mentioned user's inbox
    uniqueMentionedMemberIds.forEach(async (recipientId) => {
      const linkText = workspaceName && rowId ? ` (task:${workspaceName}:${rowId})` : '';
      const messageText = `I mentioned you in ${sourceTitle}: "${preview}"${linkText}`;
      
      try {
        await createMessage({
          senderId: actorId || '',
          receiverId: recipientId,
          text: messageText,
        });
      } catch (err) {
        console.error('Failed to create mention message:', err);
      }
    });
  };

  const markNotificationAsRead = (notificationId: string) => {
    setNotifications(prev =>
      prev.map(notification =>
        notification.id === notificationId ? { ...notification, read: true } : notification
      )
    );
  };

  const markAllNotificationsAsRead = () => {
    if (!currentTeamMember) return;
    setNotifications(prev =>
      prev.map(notification =>
        notification.recipientId === currentTeamMember.id ? { ...notification, read: true } : notification
      )
    );
  };

  // New Contact Form State
  const [newFirstName, setNewFirstName] = useState('');
  const [newLastName, setNewLastName] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newCompanyId, setNewCompanyId] = useState('');
  const [newAssignedToId, setNewAssignedToId] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newStatus, setNewStatus] = useState<Status>('Lead');
  const [newContactGroupId, setNewContactGroupId] = useState('');
  
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [editingGroupName, setEditingGroupName] = useState('');
  const [editingGroupColor, setEditingGroupColor] = useState('');
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());

  const [activeDragId, setActiveDragId] = useState<string | null>(null);

  const handleUpdateContact = async (id: string, field: keyof Contact, value: any) => {
    setContacts(prev => prev.map(c => c.id === id ? { ...c, [field]: value } : c));
    try {
      await updateContact(id, { [field]: value });
    } catch (e) {
      console.error('Failed to update contact in Firebase', e);
    }
  };

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        delay: 200,
        tolerance: 5,
      },
      bypassActivationConstraint({ event }) {
        const target = event.target as HTMLElement | null;
        if (target && target.closest) {
          return !!(target.closest('[data-drag-handle]') || target.closest('.drag-handle'));
        }
        return false;
      }
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const [sortConfig, setSortConfig] = useState<{ column: string; direction: 'asc' | 'desc' } | null>(null);

  const handleSort = (column: string) => {
    setSortConfig(prev => {
      if (prev?.column !== column) return { column, direction: 'asc' };
      if (prev.direction === 'asc') return { column, direction: 'desc' };
      return null;
    });
  };

  const filteredContacts = useMemo(() => {
    return contacts.filter(c => {
      const company = companies.find(comp => comp.id === c.companyId);
      return c.firstName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.lastName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (company && company.name.toLowerCase().includes(searchQuery.toLowerCase())) ||
        c.email.toLowerCase().includes(searchQuery.toLowerCase());
    });
  }, [contacts, companies, searchQuery]);

  const contactsByGroup = useMemo(() => {
    const fallbackGroupId = contactGroups[0]?.id || '';

    const grouped = contactGroups.map(group => ({
      ...group,
      contacts: filteredContacts.filter(contact => (contact.groupId || fallbackGroupId) === group.id),
    }));

    if (!sortConfig) return grouped;

    return grouped.map(group => {
      const sortedContacts = [...group.contacts].sort((a, b) => {
        let aVal = '';
        let bVal = '';

        if (sortConfig.column === 'firstName') {
          aVal = a.firstName;
          bVal = b.firstName;
        } else if (sortConfig.column === 'lastName') {
          aVal = a.lastName;
          bVal = b.lastName;
        } else if (sortConfig.column === 'title') {
          aVal = a.title || '';
          bVal = b.title || '';
        } else if (sortConfig.column === 'phone') {
          aVal = a.phone || '';
          bVal = b.phone || '';
        } else if (sortConfig.column === 'companyId') {
          const compA = companies.find(c => c.id === a.companyId);
          const compB = companies.find(c => c.id === b.companyId);
          aVal = compA ? compA.name : '';
          bVal = compB ? compB.name : '';
        } else if (sortConfig.column === 'assignedToId') {
          aVal = teamMembers.find(member => member.id === a.assignedToId)?.name || '';
          bVal = teamMembers.find(member => member.id === b.assignedToId)?.name || '';
        } else if (sortConfig.column === 'email') {
          aVal = a.email || '';
          bVal = b.email || '';
        }

        const cmp = aVal.toLowerCase().localeCompare(bVal.toLowerCase());
        return sortConfig.direction === 'asc' ? cmp : -cmp;
      });

      return {
        ...group,
        contacts: sortedContacts,
      };
    });
  }, [contactGroups, filteredContacts, sortConfig, companies, teamMembers]);

  const handleCreateContactGroup = async () => {
    const colors = ['#D32F2F', '#10B981', '#1061E3', '#8B5CF6', '#F59E0B', '#0D9488'];
    try {
      const newId = await createContactGroup({
        name: 'New Group',
        color: colors[contactGroups.length % colors.length],
        order: contactGroups.length,
      });
      setEditingGroupId(newId);
      setEditingGroupName('New Group');
      setEditingGroupColor(colors[contactGroups.length % colors.length]);
    } catch (e) {
      console.error('Failed to create contact group', e);
      alert('Failed to create group. Check console.');
    }
  };
  
  const handleSaveContactGroup = async (id: string) => {
    if (editingGroupName.trim()) {
      try {
        await updateContactGroup(id, { 
          name: editingGroupName.trim(),
          color: editingGroupColor 
        });
      } catch (e) {
        console.error('Failed to update contact group', e);
      }
    }
    setEditingGroupId(null);
    setEditingGroupName('');
    setEditingGroupColor('');
  };

  const handleToggleWorkspaceAccess = async (memberId: string, workspaceName: string, hasAccess: boolean) => {
    const member = teamMembers.find(m => m.id === memberId);
    if (!member) return;

    const currentAllowed = member.permissions?.allowedWorkspaces || [];
    let newAllowed: string[];

    if (hasAccess) {
      if (!currentAllowed.includes(workspaceName)) {
        newAllowed = [...currentAllowed, workspaceName];
      } else {
        newAllowed = currentAllowed;
      }
    } else {
      newAllowed = currentAllowed.filter(w => w !== workspaceName);
    }

    try {
      await updateTeamMember(memberId, {
        permissions: {
          ...member.permissions,
          allowedWorkspaces: newAllowed
        }
      });
    } catch (e) {
      console.error('Failed to update workspace access', e);
    }
  };

  const toggleGroupCollapse = (id: string) => {
    setCollapsedGroups(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const openAddModal = () => {
    setEditingContactId(null);
    setActivities([]);
    setNewFirstName('');
    setNewLastName('');
    setNewTitle('');
    setNewPhone('');
    setNewCompanyId('');
    setNewAssignedToId('');
    setNewEmail('');
    setNewStatus('Lead');
    setNewContactGroupId(contactGroups[0]?.id || '');
    setIsAddModalOpen(true);
  };

  const openEditModal = (contact: Contact) => {
    setEditingContactId(contact.id);
    setActivities([]);
    setNewFirstName(contact.firstName || '');
    setNewLastName(contact.lastName || '');
    setNewTitle(contact.title || '');
    setNewPhone(contact.phone || '');
    setNewCompanyId(contact.companyId || '');
    setNewAssignedToId(contact.assignedToId || '');
    setNewEmail(contact.email || '');
    setNewStatus(contact.status || 'Lead');
    setNewContactGroupId(contact.groupId || contactGroups[0]?.id || '');
    setIsAddModalOpen(true);
  };

  const closeEditModal = () => {
    setIsAddModalOpen(false);
    setEditingContactId(null);
  };

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (editingContactId) {
      try {
        await updateContact(editingContactId, {
          firstName: newFirstName,
          lastName: newLastName,
          title: newTitle,
          phone: newPhone,
          companyId: newCompanyId,
          assignedToId: newAssignedToId,
          email: newEmail,
          status: newStatus,
          groupId: newContactGroupId,
        });
      } catch (err) {
        console.error('Failed to update contact', err);
        alert('Failed to save contact to Firestore. Check console for details (often Security Rules).');
        return;
      }
    } else {
      const initials = (newFirstName[0] || '') + (newLastName[0] || '').toUpperCase() || 'NA';
      const colors = ['#1061E3', '#8B5CF6', '#F59E0B', '#10B981', '#EF4444'];
      const randomColor = colors[Math.floor(Math.random() * colors.length)];
      
      const newContact: Omit<Contact, 'id'> = {
        firstName: newFirstName,
        lastName: newLastName,
        title: newTitle,
        phone: newPhone,
        companyId: newCompanyId,
        email: newEmail,
        status: newStatus,
        groupId: newContactGroupId,
        assignedToId: newAssignedToId
      };

      try {
        await createContact(newContact);
      } catch (err) {
        console.error('Failed to create contact', err);
        alert('Failed to create contact in Firestore. Check console for details (often Security Rules).');
        return;
      }
    }
    
    closeEditModal();
  };

  const handleDragStart = (event: DragStartEvent) => {
    setActiveDragId(event.active.id as string);
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeId = active.id;
    const overId = over.id;

    if (activeId === overId) return;

    const isActiveContact = active.data.current?.contact;
    const isOverContact = over.data.current?.contact;

    if (!isActiveContact) return;

    const activeGroupId = isActiveContact.groupId || contactGroups[0]?.id;
    const overGroupId = isOverContact ? (isOverContact.groupId || contactGroups[0]?.id) : overId;

    if (activeGroupId !== overGroupId && contactGroups.some(group => group.id === overGroupId)) {
      setContacts((prev) => {
        const activeIndex = prev.findIndex(c => c.id === activeId);
        const overIndex = prev.findIndex(c => c.id === overId);

        const newContacts = [...prev];
        const [movedContact] = newContacts.splice(activeIndex, 1);
        movedContact.groupId = overGroupId as string;

        if (overIndex >= 0) {
          newContacts.splice(overIndex, 0, movedContact);
        } else {
          newContacts.push(movedContact);
        }

        return newContacts;
      });
    }
  };

  const handleDeleteContact = async (id: string) => {
    if (confirm('Are you sure you want to delete this contact?')) {
      try {
        await deleteContact(id);
      } catch (e) {
        console.error('Failed to delete contact', e);
        alert('Failed to delete contact. Check console.');
      }
    }
  };

  const handleDeleteContactGroup = async (id: string) => {
    if (confirm('Are you sure you want to delete this group? All contacts in this group will remain, but they will lose their group association.')) {
      try {
        await deleteContactGroup(id);
      } catch (e) {
        console.error('Failed to delete contact group', e);
        alert('Failed to delete group. Check console.');
      }
    }
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveDragId(null);

    if (!over) return;

    const activeId = active.id;
    const overId = over.id;
    const activeType = active.data.current?.type;

    if (activeType === 'group') {
      const activeIndex = contactGroups.findIndex(g => g.id === activeId);
      const overIndex = contactGroups.findIndex(g => g.id === overId);

      if (activeIndex !== -1 && overIndex !== -1 && activeIndex !== overIndex) {
        const newGroups = arrayMove(contactGroups, activeIndex, overIndex);
        // Update local state immediately for smooth UI
        setContactGroups(newGroups);
        // Persist all group orders
        newGroups.forEach(async (group, index) => {
          try {
            await updateContactGroup(group.id, { order: index });
          } catch (e) {
            console.error('Failed to update group order', e);
          }
        });
      }
      return;
    }

    if (activeId !== overId) {
      setContacts((prev) => {
        const activeIndex = prev.findIndex(c => c.id === activeId);
        const overIndex = prev.findIndex(c => c.id === overId);

        if (activeIndex !== -1 && overIndex !== -1) {
          return arrayMove(prev, activeIndex, overIndex);
        }
        return prev;
      });
    }

    // Persist the moved contact's groupId to Firebase
    const movedContact = contacts.find(c => c.id === activeId);
    if (movedContact && movedContact.groupId) {
      try {
        await updateContact(movedContact.id, { groupId: movedContact.groupId });
      } catch (e) {
        console.error('Failed to update contact group in Firebase', e);
      }
    }
  };

  const activeDragContact = activeDragId ? contacts.find(c => c.id === activeDragId) : null;


  if (authLoading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-[#F7F8FA]">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-[#1061E3] border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-[#8E9299] font-medium">Loading Awebco...</p>
        </div>
      </div>
    );
  }

  if (!currentTeamMember) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-[#F7F8FA] text-[#1C1F23]">
        <form onSubmit={login} className="bg-white p-8 rounded-lg border border-[#E2E4E9] shadow-sm max-w-sm w-full">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="Awebco Logo" className="w-12 h-12 mx-auto mb-4 object-contain" />
          <h1 className="text-xl font-bold mb-2 text-center">Welcome to Awebco</h1>
          <p className="text-sm text-[#8E9299] mb-6 text-center">Log in with your team account.</p>
          {authError && (
            <div className="mb-4 rounded-md border border-[#FEE2E2] bg-[#FEF2F2] px-3 py-2 text-sm text-[#B91C1C]">
              {authError}
            </div>
          )}
          <div className="mb-4">
            <label className="block text-xs font-semibold text-[#8E9299] mb-1.5 uppercase tracking-wider">Email</label>
            <input
              type="email"
              value={loginEmail}
              onChange={e => setLoginEmail(e.target.value)}
              className="w-full px-3 py-2 border border-[#E2E4E9] rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#1061E3] focus:border-transparent"
              required
            />
          </div>
          <div className="mb-6">
            <label className="block text-xs font-semibold text-[#8E9299] mb-1.5 uppercase tracking-wider">Password</label>
            <input
              type="password"
              value={loginPassword}
              onChange={e => setLoginPassword(e.target.value)}
              className="w-full px-3 py-2 border border-[#E2E4E9] rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#1061E3] focus:border-transparent"
              required
            />
          </div>
          <button 
            type="submit"
            className="w-full bg-[#1061E3] hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-md transition-colors"
          >
            Log in
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen w-full bg-[#F7F8FA] text-[#1C1F23] font-sans overflow-hidden">
      <div className="flex flex-grow min-h-0 overflow-hidden">
      {dataError ? (
        <div className="fixed top-4 right-4 z-[100] max-w-md rounded-md border border-[#FEE2E2] bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C] shadow-sm">
          {dataError}
        </div>
      ) : null}
      {/* Sidebar Backdrop on Mobile */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsSidebarOpen(false)}
            className="fixed inset-0 bg-black/40 backdrop-blur-xs z-40 md:hidden"
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <aside 
        className={`fixed inset-y-0 left-0 z-50 w-[220px] bg-[#003366] border-r border-[#002244] flex flex-col shrink-0 overflow-y-auto transition-transform duration-300 md:static md:translate-x-0 ${
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-6 flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="Awebco Logo" className="w-8 h-8 object-contain rounded bg-white p-0.5 shadow-sm" />
          <span className="font-bold text-lg tracking-tight text-white">Awebco</span>
        </div>

        <div className="px-5 pb-4">
          <div className="relative">
            <select 
              value={visibleNavFilter}
              onChange={e => setNavFilter(e.target.value as any)}
              className="w-full bg-[#002244] border border-[#004080] text-white rounded-md px-3 py-2 text-sm font-medium appearance-none focus:outline-none focus:ring-2 focus:ring-[#66B2FF] cursor-pointer hover:bg-[#002a55] transition-colors"
            >
              <option value="All">All Apps</option>
              {canAccessCRM && <option value="CRM">CRM</option>}
              <option value="Workspace">Workspace</option>
            </select>
            <div className="absolute inset-y-0 right-3 flex items-center pointer-events-none">
              <ChevronDown className="w-4 h-4 text-[#88AADD]" />
            </div>
          </div>
        </div>

        <nav className="py-2.5">
          {NAV_ITEMS_MAIN.map(item => {
            const isInbox = item.name === 'Inbox';
            const showUnreadBadge = isInbox && unreadInboxCount > 0;

            return (
              <div 
                key={item.name}
                onClick={() => handleNavClick(item.name)}
                className={`px-5 py-2 text-sm flex items-center justify-between cursor-pointer transition-colors ${
                  activeContentNav === item.name 
                    ? 'text-white bg-[#004080] border-r-[3px] border-[#66B2FF] font-medium' 
                    : 'text-[#B3D4FF] hover:bg-[#002244] hover:text-white border-r-[3px] border-transparent'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <item.icon className={`w-4 h-4 shrink-0 ${activeContentNav === item.name ? 'text-[#66B2FF]' : 'text-[#88AADD]'}`} />
                  <span>{item.name}</span>
                </div>
                {showUnreadBadge && (
                  <span className="bg-[#D32F2F] text-white text-[10px] font-bold min-w-[18px] h-[18px] px-1.5 rounded-full shrink-0 flex items-center justify-center leading-none shadow-sm">
                    {unreadInboxCount > 9 ? '9+' : unreadInboxCount}
                  </span>
                )}
              </div>
            );
          })}
        </nav>

        {canAccessCRM && (visibleNavFilter === 'All' || visibleNavFilter === 'CRM') && (
          <nav className="py-2.5">
            <div className="text-[11px] font-bold uppercase text-[#88AADD] px-5 pb-2 tracking-wide">
              CRM
            </div>
            {NAV_ITEMS_CRM.map(item => {
              let count = 0;
              if (item.name === 'Deals / Sales') {
                count = deals.filter(d => d.status !== 'WON' && d.status !== 'LOST').length;
              }

              const isActive = activeContentNav === item.name;

              return (
                <div 
                  key={item.name}
                  onClick={() => handleNavClick(item.name)}
                  className={`px-5 py-2 text-sm flex items-center justify-between cursor-pointer transition-colors ${
                    isActive 
                      ? 'text-white bg-[#004080] border-r-[3px] border-[#66B2FF] font-medium' 
                      : 'text-[#B3D4FF] hover:bg-[#002244] hover:text-white border-r-[3px] border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <item.icon className={`w-4 h-4 ${isActive ? 'text-[#66B2FF]' : 'text-[#88AADD]'}`} />
                    <span>{item.name}</span>
                  </div>
                  {count > 0 && (
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full select-none ${
                      isActive 
                        ? 'bg-[#0059b3] text-white' 
                        : 'bg-[#002244] text-[#B3D4FF]'
                    }`}>
                      {count}
                    </span>
                  )}
                </div>
              );
            })}
          </nav>
        )}

        {(visibleNavFilter === 'All' || visibleNavFilter === 'Workspace') && (
          <nav className="py-2.5">
            <div className="text-[11px] font-bold uppercase text-[#88AADD] px-5 pb-2 tracking-wide">
              Workspace
            </div>
            {visibleWorkspaceItems.map(item => {
              const isActive = activeContentNav === item.name;
              const isSupportTickets = item.name === 'Support Tickets';
              const isDesignPrint = item.name === 'Design & Print';

              return (
                <div 
                  key={item.name}
                  onClick={() => handleNavClick(item.name)}
                  className={`px-5 py-2 text-sm flex items-center justify-between cursor-pointer transition-colors ${
                    isActive 
                      ? 'text-white bg-[#004080] border-r-[3px] border-[#66B2FF] font-medium' 
                      : 'text-[#B3D4FF] hover:bg-[#002244] hover:text-white border-r-[3px] border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <item.icon className={`w-4 h-4 ${isActive ? 'text-[#66B2FF]' : 'text-[#88AADD]'}`} />
                    <span>{item.name}</span>
                  </div>
                  {isSupportTickets && notStartedSupportTicketsCount > 0 && (
                    <span className="bg-[#EA580C] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full select-none shadow-sm min-w-[18px] text-center">
                      {notStartedSupportTicketsCount}
                    </span>
                  )}
                  {isDesignPrint && notStartedDpTicketsCount > 0 && (
                    <span className="bg-[#EA580C] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full select-none shadow-sm min-w-[18px] text-center">
                      {notStartedDpTicketsCount}
                    </span>
                  )}
                </div>
              );
            })}
          </nav>
        )}
      </aside>

      {/* Main Content */}
      <main className="flex-grow flex flex-col overflow-hidden relative bg-[#F7F8FA]">
        {/* Global Top Navigation */}
        <header className="h-14 bg-white border-b border-[#E2E4E9] flex items-center justify-between md:justify-end px-4 md:px-6 shrink-0 z-20">
          <button 
            onClick={() => setIsSidebarOpen(true)}
            className="p-1 text-[#8E9299] hover:text-[#1C1F23] md:hidden rounded transition-colors mr-2 cursor-pointer"
            title="Open Sidebar"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-3 md:gap-5">
            <div className="relative" ref={notificationsRef}>
              <button
                onClick={() => setIsNotificationsOpen(prev => !prev)}
                className={`relative hover:text-[#1C1F23] transition-colors ${isNotificationsOpen ? 'text-[#1061E3]' : 'text-[#8E9299]'}`}
                title="Notifications"
              >
                <Bell className="w-5 h-5" />
                {unreadNotificationCount > 0 && (
                  <span className="absolute -top-2 -right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-[#D32F2F] text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadNotificationCount > 9 ? '9+' : unreadNotificationCount}
                  </span>
                )}
              </button>

              {isNotificationsOpen && (
                <div className="absolute right-0 top-10 w-[360px] bg-white border border-[#E2E4E9] rounded-xl shadow-xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#E2E4E9] flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-[#1C1F23]">Notifications</h3>
                      <p className="text-xs text-[#8E9299]">
                        {unreadNotificationCount > 0 ? `${unreadNotificationCount} unread` : 'All caught up'}
                      </p>
                    </div>
                    {userNotifications.length > 0 && (
                      <button
                        onClick={markAllNotificationsAsRead}
                        className="text-xs font-semibold text-[#1061E3] hover:text-blue-700 transition-colors"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>

                  <div className="max-h-[420px] overflow-y-auto">
                    {userNotifications.length === 0 ? (
                      <div className="px-4 py-8 text-center text-sm text-[#8E9299]">
                        No notifications yet.
                      </div>
                    ) : (
                      userNotifications.map(notification => (
                        <button
                          key={notification.id}
                          onClick={() => {
                            markNotificationAsRead(notification.id);
                            if (notification.workspace && notification.rowId) {
                              handleOpenTask(notification.workspace, notification.rowId);
                            } else if (notification.type === 'message') {
                              handleNavClick('Inbox');
                            }
                          }}
                          className={`w-full text-left px-4 py-3 border-b border-[#F0F2F5] hover:bg-[#F9FAFB] transition-colors ${notification.read ? 'bg-white' : 'bg-[#F5F9FF]'}`}
                        >
                          <div className="flex items-start justify-between gap-3 mb-1">
                            <p className="text-sm text-[#1C1F23]">
                              {notification.type === 'message' ? (
                                <>
                                  <span className="font-semibold">{notification.actorName}</span> sent you a message
                                </>
                              ) : (
                                <>
                                  <span className="font-semibold">{notification.actorName}</span> mentioned you in {notification.sourceLabel.toLowerCase()}
                                </>
                              )}
                            </p>
                            {!notification.read && (
                              <span className="mt-1 w-2 h-2 rounded-full bg-[#1061E3] shrink-0" />
                            )}
                          </div>
                          <p className="text-xs font-semibold text-[#4A4D53] truncate">{notification.sourceTitle}</p>
                          <p className="text-xs text-[#8E9299] mt-1 whitespace-pre-wrap break-words">{notification.preview}</p>
                           <p className="text-[10px] text-[#8E9299] mt-2">
                             {(() => { try { const raw: any = notification.createdAt; const d = raw?.toDate?.() instanceof Date ? raw.toDate() : new Date(notification.createdAt); return isNaN(d.getTime()) ? '' : new Intl.DateTimeFormat('en-US', { dateStyle: 'short', timeStyle: 'short' }).format(d); } catch { return ''; } })()}
                           </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
            <button 
              onClick={() => handleNavClick('Settings')} 
              className={`hover:text-[#1C1F23] transition-colors ${activeContentNav === 'Settings' ? 'text-[#1061E3]' : 'text-[#8E9299]'}`}
              title="Settings"
            >
              <SettingsIcon className="w-5 h-5" />
            </button>
            <button 
              onClick={logout} 
              className="text-[#8E9299] hover:text-[#D32F2F] transition-colors"
              title="Log Out"
            >
              <LogOut className="w-5 h-5" />
            </button>
            <div className="h-6 w-px bg-[#E2E4E9]"></div>
            <button 
              onClick={() => handleNavClick('Profile')} 
              className="w-8 h-8 rounded-full bg-[#003366] text-white flex items-center justify-center font-bold text-xs shrink-0 border-2 border-transparent hover:border-[#1061E3] transition-all cursor-pointer shadow-sm hover:shadow"
              title="Profile"
            >
              {currentTeamMember?.initials || 'A'}
            </button>
          </div>
        </header>

        <div className="flex-grow relative overflow-hidden">
          {canAccessCRM && activeContentNav === 'Contacts' ? (
          <div className="flex-grow flex flex-col overflow-hidden absolute inset-0">
            {/* Top Bar */}
            <header className="min-h-16 md:h-16 bg-white border-b border-[#E2E4E9] flex flex-col md:flex-row items-stretch md:items-center justify-between p-4 md:px-6 gap-3 shrink-0">
              <div className="bg-[#F0F2F5] rounded-md px-3 py-2 flex items-center gap-2 w-full md:w-[300px] focus-within:ring-2 focus-within:ring-[#1061E3] transition-shadow">
                <Search className="w-4 h-4 text-[#8E9299]" />
                <input 
                  type="text"
                  placeholder="Search in Contacts..."
                  className="bg-transparent border-none outline-none text-sm w-full text-[#1C1F23] placeholder:text-[#8E9299]"
                  value={searchQuery || ''}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <div className="flex gap-3 justify-end">
                {selectedCount > 0 && (
                  <button 
                    onClick={handleExportSelectedContacts}
                    className="px-4 py-2 rounded-md text-sm font-semibold cursor-pointer border border-[#E2E4E9] bg-white text-[#1C1F23] hover:bg-gray-100 transition-colors flex items-center gap-2 justify-center"
                  >
                    <Upload className="w-4 h-4" />
                    Export Selected ({selectedCount})
                  </button>
                )}
                <button 
                  onClick={() => {
                    setImportTargetGroupId(contactGroups[0]?.id || '');
                    setIsImportModalOpen(true);
                  }}
                  className="px-4 py-2 rounded-md text-sm font-semibold cursor-pointer border border-[#E2E4E9] bg-white text-[#4A4D53] hover:bg-gray-100 transition-colors flex items-center gap-2 justify-center"
                >
                  <Download className="w-4 h-4" />
                  Import
                </button>
                <button 
                  onClick={openAddModal}
                  className="px-4 py-2 rounded-md text-sm font-semibold cursor-pointer border border-[#1061E3] bg-[#1061E3] text-white hover:bg-blue-700 transition-colors flex items-center gap-2 justify-center"
                >
                  <Plus className="w-4 h-4" />
                  New Contact
                </button>
              </div>
            </header>

            {/* View Header */}
            <div className="p-6 shrink-0">
              <div className="flex items-center justify-between mb-4">
                <h1 className="m-0 text-2xl font-bold text-[#1C1F23]">Contacts View</h1>
                <div className="flex items-center gap-4">
                  <button
                    onClick={handleCreateContactGroup}
                    className="flex items-center gap-1.5 text-sm font-semibold text-[#1061E3] hover:text-blue-700 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    Add Group
                  </button>
                </div>
              </div>
            </div>

            {/* Table Container */}
            <div className="flex-grow px-6 pb-6 overflow-auto">
              <DndContext 
                id="contacts-dnd-context"
                sensors={sensors}
                collisionDetection={closestCenter}
                accessibility={{ restoreFocus: false }}
                onDragStart={handleDragStart}
                onDragOver={handleDragOver}
                onDragEnd={handleDragEnd}
              >
                <SortableContext items={contactGroups.map(g => g.id)} strategy={verticalListSortingStrategy}>
                  {contactsByGroup.map(group => (
                    <SortableGroupSection 
                      key={group.id} 
                      group={group} 
                      onImport={() => {
                        setImportTargetGroupId(group.id);
                        setIsImportModalOpen(true);
                      }}
                      onEdit={() => {
                        setEditingGroupId(group.id);
                        setEditingGroupName(group.name);
                        setEditingGroupColor(group.color);
                      }}
                      onDelete={() => handleDeleteContactGroup(group.id)}
                      onRowClick={openEditModal}
                      onUpdateContact={handleUpdateContact}
                      onDeleteContact={handleDeleteContact}
                      teamMembers={teamMembers}
                      companies={companies}
                      editingGroupId={editingGroupId}
                      editingGroupName={editingGroupName}
                      editingGroupColor={editingGroupColor}
                      setEditingGroupName={setEditingGroupName}
                      setEditingGroupColor={setEditingGroupColor}
                      handleSaveContactGroup={handleSaveContactGroup}
                      isCollapsed={collapsedGroups.has(group.id)}
                      onToggleCollapse={toggleGroupCollapse}
                      sortConfig={sortConfig}
                      onSort={handleSort}
                      selectedContactIds={selectedContactIds}
                      onToggleSelectContact={handleToggleSelectContact}
                      onToggleSelectGroupContacts={handleToggleSelectGroupContacts}
                    />
                  ))}
                </SortableContext>

                <DragOverlay>
                  {activeDragContact ? (
                    <table className="w-full border-collapse bg-white rounded-lg shadow-lg overflow-hidden text-left opacity-90">
                      <tbody>
                        <tr className="bg-white">
                          <td className="px-4 py-3 text-[13px] border-b border-[#F0F2F5] w-10">
                            <div className="text-[#8E9299]">
                              <GripVertical className="w-4 h-4" />
                            </div>
                          </td>
                          <td className="px-4 py-3 text-[13px] border-b border-[#F0F2F5] w-[120px]"><strong>{activeDragContact.firstName}</strong></td>
                          <td className="px-4 py-3 text-[13px] border-b border-[#F0F2F5] w-[120px]"><strong>{activeDragContact.lastName}</strong></td>
                          <td className="px-4 py-3 text-[13px] border-b border-[#F0F2F5]">{activeDragContact.title}</td>
                          <td className="px-4 py-3 text-[13px] border-b border-[#F0F2F5]">{activeDragContact.phone}</td>
                          <td className="px-4 py-3 text-[13px] border-b border-[#F0F2F5]">{companies.find(c => c.id === activeDragContact.companyId)?.name || '-'}</td>
                          <td className="px-4 py-3 text-[13px] border-b border-[#F0F2F5]">
                            <div 
                              className="w-6 h-6 rounded-full inline-flex items-center justify-center text-white text-[10px] font-bold"
                              style={{ backgroundColor: teamMembers.find(m => m.id === activeDragContact.assignedToId)?.color || '#ccc' }}
                            >
                              {teamMembers.find(m => m.id === activeDragContact.assignedToId)?.initials || '?'}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-[13px] border-b border-[#F0F2F5]">{activeDragContact.email}</td>
                          <td className="px-4 py-3 text-[13px] border-b border-[#F0F2F5]">
                            <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold uppercase ${
                              activeDragContact.status === 'Lead' ? 'bg-[#FFEBEB] text-[#D32F2F]' : 'bg-[#ECFDF3] text-[#10B981]'
                            }`}>
                              {activeDragContact.status}
                            </span>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  ) : null}
                </DragOverlay>
              </DndContext>
            </div>
          </div>
        ) : activeContentNav === 'My Tasks' ? (
          <MyTasksView teamMembers={teamMembers} companies={companies} contacts={contacts} currentUserId={currentTeamMember?.id} onOpenTask={handleOpenTask} />
        ) : activeContentNav === 'Inbox' ? (
          <InboxView 
            teamMembers={teamMembers} 
            currentUserId={currentTeamMember?.id} 
            messages={chatMessages} 
            onNavigateTask={handleOpenTask}
          />
        ) : activeContentNav === 'Awebco' ? (
          <WorkspaceProjectView key={`awebco-${workspaceOpenRequest?.navName === 'Awebco' ? workspaceOpenRequest.requestId : 'base'}`} teamMembers={teamMembers} companies={companies} projectType="Awebco" flagKey="awebco" currentUserName={currentUserName} currentUserId={currentTeamMember?.id} openRowId={workspaceOpenRequest?.navName === 'Awebco' ? workspaceOpenRequest.rowId : undefined} onMention={createMentionNotifications} canManageBoardMembers={canManageBoardMembers} onUpdateMemberPermissions={handleToggleWorkspaceAccess} useFullScreenUnifiedTicketView={useFullScreenUnifiedTicketView} allowDeletingRows={canDeleteRows} allowDeletingGroups={canDeleteGroups} allowDeletingColumns={canDeleteColumns} onCloseRow={handleCloseRow} />
        ) : activeContentNav === 'Websites' ? (
          <WorkspaceProjectView key={`web-${workspaceOpenRequest?.navName === 'Websites' ? workspaceOpenRequest.requestId : 'base'}`} teamMembers={teamMembers} companies={companies} projectType="Websites" flagKey="web" currentUserName={currentUserName} currentUserId={currentTeamMember?.id} openRowId={workspaceOpenRequest?.navName === 'Websites' ? workspaceOpenRequest.rowId : undefined} onMention={createMentionNotifications} canManageBoardMembers={canManageBoardMembers} onUpdateMemberPermissions={handleToggleWorkspaceAccess} useFullScreenUnifiedTicketView={useFullScreenUnifiedTicketView} allowDeletingRows={canDeleteRows} allowDeletingGroups={canDeleteGroups} allowDeletingColumns={canDeleteColumns} onCloseRow={handleCloseRow} />
        ) : activeContentNav === 'Design & Print' ? (
          <WorkspaceProjectView key={`dp-${workspaceOpenRequest?.navName === 'Design & Print' ? workspaceOpenRequest.requestId : 'base'}`} teamMembers={teamMembers} companies={companies} projectType="Design & Print" flagKey="dp" currentUserName={currentUserName} currentUserId={currentTeamMember?.id} openRowId={workspaceOpenRequest?.navName === 'Design & Print' ? workspaceOpenRequest.rowId : undefined} onMention={createMentionNotifications} canManageBoardMembers={canManageBoardMembers} onUpdateMemberPermissions={handleToggleWorkspaceAccess} useFullScreenUnifiedTicketView={useFullScreenUnifiedTicketView} allowDeletingRows={canDeleteRows} allowDeletingGroups={canDeleteGroups} allowDeletingColumns={canDeleteColumns} onCloseRow={handleCloseRow} />
        ) : activeContentNav === 'Google Ads' ? (
          <WorkspaceProjectView key={`ppc-${workspaceOpenRequest?.navName === 'Google Ads' ? workspaceOpenRequest.requestId : 'base'}`} teamMembers={teamMembers} companies={companies} projectType="Google Ads" flagKey="ppc" currentUserName={currentUserName} currentUserId={currentTeamMember?.id} openRowId={workspaceOpenRequest?.navName === 'Google Ads' ? workspaceOpenRequest.rowId : undefined} onMention={createMentionNotifications} canManageBoardMembers={canManageBoardMembers} onUpdateMemberPermissions={handleToggleWorkspaceAccess} useFullScreenUnifiedTicketView={useFullScreenUnifiedTicketView} allowDeletingRows={canDeleteRows} allowDeletingGroups={canDeleteGroups} allowDeletingColumns={canDeleteColumns} onCloseRow={handleCloseRow} />
        ) : activeContentNav === 'Local Listings' ? (
          <WorkspaceProjectView key={`ll-${workspaceOpenRequest?.navName === 'Local Listings' ? workspaceOpenRequest.requestId : 'base'}`} teamMembers={teamMembers} companies={companies} projectType="Local Listings" flagKey="ll" currentUserName={currentUserName} currentUserId={currentTeamMember?.id} openRowId={workspaceOpenRequest?.navName === 'Local Listings' ? workspaceOpenRequest.rowId : undefined} onMention={createMentionNotifications} canManageBoardMembers={canManageBoardMembers} onUpdateMemberPermissions={handleToggleWorkspaceAccess} useFullScreenUnifiedTicketView={useFullScreenUnifiedTicketView} allowDeletingRows={canDeleteRows} allowDeletingGroups={canDeleteGroups} allowDeletingColumns={canDeleteColumns} onCloseRow={handleCloseRow} />
        ) : activeContentNav === 'SEO' ? (
          <WorkspaceProjectView key={`seo-${workspaceOpenRequest?.navName === 'SEO' ? workspaceOpenRequest.requestId : 'base'}`} teamMembers={teamMembers} companies={companies} projectType="SEO" flagKey="seo" currentUserName={currentUserName} currentUserId={currentTeamMember?.id} openRowId={workspaceOpenRequest?.navName === 'SEO' ? workspaceOpenRequest.rowId : undefined} onMention={createMentionNotifications} canManageBoardMembers={canManageBoardMembers} onUpdateMemberPermissions={handleToggleWorkspaceAccess} useFullScreenUnifiedTicketView={useFullScreenUnifiedTicketView} allowDeletingRows={canDeleteRows} allowDeletingGroups={canDeleteGroups} allowDeletingColumns={canDeleteColumns} onCloseRow={handleCloseRow} />
        ) : activeContentNav === 'Social Media' ? (
          <WorkspaceProjectView key={`social-${workspaceOpenRequest?.navName === 'Social Media' ? workspaceOpenRequest.requestId : 'base'}`} teamMembers={teamMembers} companies={companies} projectType="Social Media" flagKey="smm" currentUserName={currentUserName} currentUserId={currentTeamMember?.id} openRowId={workspaceOpenRequest?.navName === 'Social Media' ? workspaceOpenRequest.rowId : undefined} onMention={createMentionNotifications} canManageBoardMembers={canManageBoardMembers} onUpdateMemberPermissions={handleToggleWorkspaceAccess} useFullScreenUnifiedTicketView={useFullScreenUnifiedTicketView} allowDeletingRows={canDeleteRows} allowDeletingGroups={canDeleteGroups} allowDeletingColumns={canDeleteColumns} onCloseRow={handleCloseRow} />
        ) : activeContentNav === 'Email Marketing' ? (
          <WorkspaceProjectView key={`em-${workspaceOpenRequest?.navName === 'Email Marketing' ? workspaceOpenRequest.requestId : 'base'}`} teamMembers={teamMembers} companies={companies} projectType="Email Marketing" flagKey="em" currentUserName={currentUserName} currentUserId={currentTeamMember?.id} openRowId={workspaceOpenRequest?.navName === 'Email Marketing' ? workspaceOpenRequest.rowId : undefined} onMention={createMentionNotifications} canManageBoardMembers={canManageBoardMembers} onUpdateMemberPermissions={handleToggleWorkspaceAccess} useFullScreenUnifiedTicketView={useFullScreenUnifiedTicketView} allowDeletingRows={canDeleteRows} allowDeletingGroups={canDeleteGroups} allowDeletingColumns={canDeleteColumns} onCloseRow={handleCloseRow} />
        ) : activeContentNav === 'Support Tickets' ? (
          <WorkspaceProjectView key={`support-${workspaceOpenRequest?.navName === 'Support Tickets' ? workspaceOpenRequest.requestId : 'base'}`} teamMembers={teamMembers} companies={companies} projectType="Support Tickets" flagKey="support" currentUserName={currentUserName} currentUserId={currentTeamMember?.id} openRowId={workspaceOpenRequest?.navName === 'Support Tickets' ? workspaceOpenRequest.rowId : undefined} onMention={createMentionNotifications} canManageBoardMembers={canManageBoardMembers} onUpdateMemberPermissions={handleToggleWorkspaceAccess} useFullScreenUnifiedTicketView={useFullScreenUnifiedTicketView} allowDeletingRows={canDeleteRows} allowDeletingGroups={canDeleteGroups} allowDeletingColumns={canDeleteColumns} onCloseRow={handleCloseRow} />
        ) : canAccessCRM && activeContentNav === 'Companies' ? (
          <CompaniesView teamMembers={teamMembers} companies={companies} setCompanies={setCompanies} contacts={contacts} proposals={proposals} allowDeletingColumns={canDeleteColumns} currentUserName={currentUserName} />
        ) : canAccessCRM && activeContentNav === 'Deals / Sales' ? (
          <DealsView 
            teamMembers={teamMembers} 
            companies={companies} 
            contacts={contacts} 
            deals={deals} 
            setDeals={setDeals} 
            proposals={proposals} 
            setProposals={setProposals} 
            currentUserName={currentUserName} 
            currentUserId={currentTeamMember?.id} 
            onMention={createMentionNotifications} 
            allowDeletingColumns={canDeleteColumns} 
            openRowId={workspaceOpenRequest?.navName === 'Deals / Sales' ? workspaceOpenRequest.rowId : undefined}
            onCloseRow={handleCloseRow}
            onOpenTask={handleOpenTask}
          />
        ) : canAccessCRM && activeContentNav === 'Proposals' ? (
          <ProposalsView
            teamMembers={teamMembers}
            companies={companies}
            contacts={contacts}
            deals={deals}
            products={products}
            proposals={proposals}
            setProposals={setProposals}
            currentUserId={currentTeamMember?.id}
            openRowId={workspaceOpenRequest?.navName === 'Proposals' ? workspaceOpenRequest.rowId : undefined}
            onCloseRow={handleCloseRow}
          />
        ) : canAccessCRM && activeContentNav === 'Price Catalog' ? (
          <ProductsServicesView products={products} setProducts={setProducts} proposals={proposals} />
        ) : canAccessCRM && activeContentNav === 'Website Calculator' ? (
          <WebsiteCalculatorView />
        ) : canAccessCRM && activeContentNav === 'Files' ? (
          <FilesView currentUserId={currentTeamMember?.id} />
        ) : activeContentNav === 'Profile' ? (
          <ProfileView teamMembers={teamMembers} setTeamMembers={setTeamMembers} currentUserId={currentTeamMember?.id} />
        ) : activeContentNav === 'Settings' ? (
          <SettingsView
            teamMembers={teamMembers}
            setTeamMembers={setTeamMembers}
            currentUserRole={currentTeamMember?.role}
            useFullScreenUnifiedTicketView={useFullScreenUnifiedTicketView}
            setUseFullScreenUnifiedTicketView={setUseFullScreenUnifiedTicketView}
            allowDeletingRows={allowDeletingRows}
            setAllowDeletingRows={setAllowDeletingRows}
            allowDeletingGroups={allowDeletingGroups}
            setAllowDeletingGroups={setAllowDeletingGroups}
            allowDeletingColumns={allowDeletingColumns}
            setAllowDeletingColumns={setAllowDeletingColumns}
          />
        ) : (
          <div className="flex-grow flex flex-col overflow-hidden absolute inset-0">
            {/* Top Bar */}
            <header className="min-h-16 md:h-16 bg-white border-b border-[#E2E4E9] flex flex-col md:flex-row items-stretch md:items-center justify-between p-4 md:px-6 gap-3 shrink-0">
              <div className="bg-[#F0F2F5] rounded-md px-3 py-2 flex items-center gap-2 w-full md:w-[300px] focus-within:ring-2 focus-within:ring-[#1061E3] transition-shadow">
                <Search className="w-4 h-4 text-[#8E9299]" />
                <input 
                  type="text"
                  placeholder={`Search in ${activeNav}...`}
                  className="bg-transparent border-none outline-none text-sm w-full text-[#1C1F23] placeholder:text-[#8E9299]"
                />
              </div>
              <div className="flex gap-3 justify-end">
                <button 
                  onClick={() => alert('This module is currently under construction.')}
                  className="px-4 py-2 rounded-md text-sm font-semibold cursor-pointer border border-[#1061E3] bg-[#1061E3] text-white hover:bg-blue-700 transition-colors flex items-center gap-2 justify-center w-full md:w-auto"
                >
                  <Plus className="w-4 h-4" />
                  New {activeContentNav === 'Companies' ? 'Company' : activeContentNav === 'Deals / Sales' ? 'Deal' : activeContentNav.replace(/s$/, '')}
                </button>
              </div>
            </header>
            <div className="flex-grow flex items-center justify-center text-[#8E9299]">
              <div className="text-center">
                <h2 className="text-xl font-semibold mb-2 text-[#1C1F23]">{activeNav}</h2>
                <p>This module is currently under construction.</p>
              </div>
            </div>
          </div>
        )}
        </div>

        {/* Email Modal */}
        {emailingContact && (
          <EmailModal contact={emailingContact} onClose={() => setEmailingContact(null)} />
        )}

        <ImportModal 
          isOpen={isImportModalOpen}
          onClose={() => setIsImportModalOpen(false)}
          teamMembers={teamMembers}
          companies={companies}
          contactGroups={contactGroups}
          defaultGroupId={importTargetGroupId}
        />

        {/* Add/Edit Contact Panel */}
        <AnimatePresence>
          {isAddModalOpen && (
            <div className="fixed inset-0 z-50 flex justify-end">
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-black/20 backdrop-blur-sm"
                onClick={closeEditModal}
              />
              <motion.div 
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                className={`relative w-full ${editingContactId ? 'max-w-4xl' : 'max-w-md'} bg-white shadow-2xl flex flex-col h-full border-l border-[#E2E4E9]`}
              >
                <div className="px-6 py-4 border-b border-[#E2E4E9] flex items-center justify-between bg-[#F9FAFB] shrink-0">
                  <h3 className="font-bold text-lg text-[#1C1F23]">
                    {editingContactId ? 'Edit Contact' : 'Add New Contact'}
                  </h3>
                  <button onClick={closeEditModal} className="text-[#8E9299] hover:text-[#1C1F23] transition-colors">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <form onSubmit={handleSaveContact} className="flex flex-col flex-grow overflow-hidden">
                  <div className="flex-grow flex overflow-hidden">
                    {/* Left Pane: Info fields */}
                    <div className={`flex-grow md:flex-none ${editingContactId ? 'md:w-[350px] border-r border-[#E2E4E9]' : 'w-full'} overflow-y-auto p-6 flex flex-col gap-4`}>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-semibold text-[#4A4D53] mb-1.5">First Name</label>
                          <input 
                            required
                            type="text" 
                            value={newFirstName || ''}
                            onChange={e => setNewFirstName(e.target.value)}
                            className="w-full px-3 py-2 border border-[#E2E4E9] rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#1061E3] focus:border-transparent"
                            placeholder="e.g. Jane"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-semibold text-[#4A4D53] mb-1.5">Last Name</label>
                          <input 
                            required
                            type="text" 
                            value={newLastName || ''}
                            onChange={e => setNewLastName(e.target.value)}
                            className="w-full px-3 py-2 border border-[#E2E4E9] rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#1061E3] focus:border-transparent"
                            placeholder="e.g. Doe"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-semibold text-[#4A4D53] mb-1.5">Title</label>
                          <input 
                            type="text" 
                            value={newTitle || ''}
                            onChange={e => setNewTitle(e.target.value)}
                            className="w-full px-3 py-2 border border-[#E2E4E9] rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#1061E3] focus:border-transparent"
                            placeholder="e.g. CEO"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-semibold text-[#4A4D53] mb-1.5">Phone</label>
                          <input 
                            type="tel" 
                            value={newPhone || ''}
                            onChange={e => setNewPhone(e.target.value)}
                            className="w-full px-3 py-2 border border-[#E2E4E9] rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#1061E3] focus:border-transparent"
                            placeholder="e.g. 555-0123"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-sm font-semibold text-[#4A4D53] mb-1.5">Company</label>
                        <select 
                          value={newCompanyId || ''}
                          onChange={e => setNewCompanyId(e.target.value)}
                          className="w-full px-3 py-2 border border-[#E2E4E9] rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#1061E3] bg-white"
                        >
                          <option value="">No Company</option>
                          {companies.map(c => (
                            <option key={c.id} value={c.id}>{c.name}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="contact-assigned-staff" className="block text-sm font-semibold text-[#4A4D53] mb-1.5">Assigned Staff</label>
                        <select
                          id="contact-assigned-staff"
                          value={newAssignedToId}
                          onChange={e => setNewAssignedToId(e.target.value)}
                          className="w-full px-3 py-2 border border-[#E2E4E9] rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#1061E3] bg-white"
                        >
                          <option value="">Unassigned</option>
                          {teamMembers.map(member => (
                            <option key={member.id} value={member.id}>{member.name}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-semibold text-[#4A4D53] mb-1.5">Email Address</label>
                        <input 
                          required
                          type="email" 
                          value={newEmail || ''}
                          onChange={e => setNewEmail(e.target.value)}
                          className="w-full px-3 py-2 border border-[#E2E4E9] rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#1061E3] focus:border-transparent"
                          placeholder="jane@acme.com"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-semibold text-[#4A4D53] mb-1.5">Group</label>
                        <select
                          value={newContactGroupId}
                          onChange={e => setNewContactGroupId(e.target.value)}
                          className="w-full px-3 py-2 border border-[#E2E4E9] rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#1061E3] focus:border-transparent bg-white"
                        >
                          {contactGroups.map(group => (
                            <option key={group.id} value={group.id}>{group.name}</option>
                          ))}
                        </select>
                      </div>

                    </div>

                    {/* Right Pane: Timeline */}
                    {editingContactId && (
                      <div className="flex-grow h-full overflow-hidden">
                        <ContactTimelinePane
                          contactId={editingContactId}
                          activities={activities}
                          currentTeamMember={currentTeamMember}
                        />
                      </div>
                    )}
                  </div>

                  <div className="p-4 border-t border-[#E2E4E9] bg-[#F9FAFB] flex justify-end gap-3 shrink-0">
                    {editingContactId && (
                      <button 
                        type="button"
                        onClick={() => {
                          handleDeleteContact(editingContactId);
                          closeEditModal();
                        }}
                        className="px-4 py-2 rounded-md text-sm font-semibold text-[#D32F2F] hover:bg-[#FEE2E2] transition-colors flex items-center gap-2 mr-auto"
                      >
                        <Trash2 className="w-4 h-4" />
                        Delete Contact
                      </button>
                    )}
                    <button 
                      type="button"
                      onClick={closeEditModal}
                      className="px-4 py-2 rounded-md text-sm font-semibold text-[#4A4D53] hover:bg-[#F0F2F5] transition-colors"
                    >
                      Cancel
                    </button>
                    <button 
                      type="submit"
                      className="px-4 py-2 rounded-md text-sm font-semibold bg-[#1061E3] text-white hover:bg-blue-700 transition-colors"
                    >
                      {editingContactId ? 'Save Changes' : 'Save Contact'}
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </main>
      </div>
    </div>
  );
}
