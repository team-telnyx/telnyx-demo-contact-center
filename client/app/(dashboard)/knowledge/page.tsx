'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import api from '../../../lib/api';
import {
  Plus,
  Search,
  Filter,
  ChevronRight,
  X,
  BookOpen,
  Trash2,
  Edit3,
  AlertCircle,
  Tag,
  Eye,
  FileText,
  Layers,
  TrendingUp,
  CheckCircle,
  Archive,
  Link2,
  Copy,
  Download,
} from 'lucide-react';
import { useSearchParams, useRouter } from 'next/navigation';

/* ── Constants ─────────────────────────────────────────────────────────── */

const STATUS_CONFIG = {
  published: {
    light: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dark: 'dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20',
    label: 'Published',
    icon: CheckCircle,
  },
  draft: {
    light: 'bg-amber-50 text-amber-700 border-amber-200',
    dark: 'dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/20',
    label: 'Draft',
    icon: Edit3,
  },
  archived: {
    light: 'bg-gray-100 text-gray-500 border-gray-200',
    dark: 'dark:bg-gray-700/30 dark:text-gray-400 dark:border-gray-600',
    label: 'Archived',
    icon: Archive,
  },
};

/* ── Helpers ───────────────────────────────────────────────────────────── */

function formatDate(dateStr: string) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });
}

function excerpt(content: string, maxLen = 150) {
  if (!content) return '';
  return content.length > maxLen ? content.slice(0, maxLen) + '…' : content;
}

function statusClasses(status: string) {
  const sc = STATUS_CONFIG[status as keyof typeof STATUS_CONFIG] || STATUS_CONFIG.draft;
  return `${sc.light} ${sc.dark}`;
}

/* ── Article Modal (Create / Edit / View) ─────────────────────────────── */

function ArticleModal({ article, mode, onClose, onSaved }: {
  article?: any;
  mode: 'view' | 'edit' | 'create';
  onClose: () => void;
  onSaved?: () => void;
}) {
  const isView = mode === 'view';
  const isNew = mode === 'create';

  const [title, setTitle] = useState(article?.title || '');
  const [content, setContent] = useState(article?.content || '');
  const [category, setCategory] = useState(article?.category || 'General');
  const [tagsInput, setTagsInput] = useState((article?.tags || []).join(', '));
  const [keywordsInput, setKeywordsInput] = useState((article?.keywords || []).join(', '));
  const [status, setStatus] = useState(article?.status || 'draft');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const copyLink = () => {
    const url = `${window.location.origin}/knowledge?id=${article.id}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      setError('Title and content are required');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = {
        title,
        content,
        category,
        tags: tagsInput.split(',').map((t) => t.trim()).filter(Boolean),
        keywords: keywordsInput.split(',').map((t) => t.trim()).filter(Boolean),
        status,
      };
      if (isNew) {
        await api.post('/knowledge', payload);
      } else {
        await api.patch(`/knowledge/${article.id}`, payload);
      }
      onSaved?.();
    } catch (err: any) {
      setError(err.message || 'Failed to save article');
    } finally {
      setSaving(false);
    }
  };

  const currentStatus = isView ? article?.status : status;
  const sc = STATUS_CONFIG[currentStatus as keyof typeof STATUS_CONFIG] || STATUS_CONFIG.draft;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 dark:bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 10 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="relative w-full max-w-3xl max-h-[85vh] overflow-y-auto rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 shadow-2xl dark:shadow-black/50"
      >
        {/* Header */}
        <div className="sticky top-0 z-10 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-500 flex items-center justify-center flex-shrink-0">
              <FileText className="w-4 h-4 text-white" />
            </div>
            <h2 className="text-[16px] font-semibold text-gray-900 dark:text-white">
              {isNew ? 'New Article' : isView ? 'View Article' : 'Edit Article'}
            </h2>
            {!isNew && (
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${statusClasses(currentStatus)}`}>
                <sc.icon className="w-3 h-3" /> {sc.label}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {!isNew && (
              <button
                onClick={copyLink}
                className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 dark:text-gray-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors"
                title="Copy article link"
              >
                {copied ? <CheckCircle className="w-4 h-4 text-emerald-500" /> : <Link2 className="w-4 h-4" />}
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body — View Mode */}
        {isView ? (
          <div className="p-6 space-y-5">
            <div>
              <h1 className="text-xl font-bold text-gray-900 dark:text-white mb-2">{article.title}</h1>
              <div className="flex items-center gap-3 text-[12px] text-gray-500 dark:text-gray-400">
                <span className="flex items-center gap-1">
                  <Layers className="w-3 h-3" /> {article.category}
                </span>
                <span className="flex items-center gap-1">
                  <Eye className="w-3 h-3" /> {article.viewCount || 0} views
                </span>
                <span>Created {formatDate(article.createdAt)}</span>
                <span>Updated {formatDate(article.updatedAt)}</span>
              </div>
            </div>

            {(article.tags?.length > 0 || article.keywords?.length > 0) && (
              <div className="flex flex-wrap gap-2">
                {article.tags?.map((t: string) => (
                  <span key={t} className="px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/20 text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                    {t}
                  </span>
                ))}
                {article.keywords?.map((k: string) => (
                  <span key={k} className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                    #{k}
                  </span>
                ))}
              </div>
            )}

            <div className="whitespace-pre-wrap text-[14px] text-gray-700 dark:text-gray-300 leading-relaxed bg-gray-50 dark:bg-gray-800/50 rounded-xl p-5 border border-gray-200 dark:border-gray-700">
              {article.content}
            </div>

            {article.author && (
              <div className="flex items-center gap-2 pt-3 border-t border-gray-200 dark:border-gray-700 text-[12px] text-gray-500 dark:text-gray-400">
                <div className="w-6 h-6 rounded-full bg-emerald-500 flex items-center justify-center text-white text-[10px] font-bold">
                  {(article.author.name || article.author.email || '?').charAt(0).toUpperCase()}
                </div>
                <span>By {article.author.name || article.author.email || 'Unknown'}</span>
              </div>
            )}

            {/* Copy link bar */}
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 text-[11px]">
              <Link2 className="w-3.5 h-3.5 text-gray-400 dark:text-gray-500 flex-shrink-0" />
              <span className="text-gray-400 dark:text-gray-500 truncate flex-1 font-mono">/knowledge?id={article.id}</span>
              <button
                onClick={copyLink}
                className="flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 transition-colors font-medium"
              >
                {copied ? <CheckCircle className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? 'Copied!' : 'Copy'}
              </button>
            </div>
          </div>
        ) : (
          /* Body — Create/Edit Form */
          <form onSubmit={handleSave} className="p-6 space-y-5">
            {error && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 text-red-600 dark:text-red-400 text-[13px]">
                <AlertCircle className="w-4 h-4 flex-shrink-0" /> {error}
              </div>
            )}

            {/* Title */}
            <div>
              <label className="block text-[12px] font-medium text-gray-600 dark:text-gray-400 uppercase tracking-wide mb-2">
                Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Article title…"
                className="w-full px-3 py-2.5 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-300 dark:border-gray-700 text-gray-900 dark:text-white text-[13px] placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/30 transition-all"
              />
            </div>

            {/* Category + Status */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-medium text-gray-600 dark:text-gray-400 uppercase tracking-wide mb-2">
                  Category
                </label>
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="e.g. Billing, Technical, FAQ"
                  className="w-full px-3 py-2.5 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-300 dark:border-gray-700 text-gray-900 dark:text-white text-[13px] placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/30 transition-all"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-gray-600 dark:text-gray-400 uppercase tracking-wide mb-2">
                  Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-300 dark:border-gray-700 text-gray-900 dark:text-white text-[13px] focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/30 transition-all"
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
            </div>

            {/* Content */}
            <div>
              <label className="block text-[12px] font-medium text-gray-600 dark:text-gray-400 uppercase tracking-wide mb-2">
                Content
              </label>
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Write the article content here…"
                rows={10}
                className="w-full px-3 py-2.5 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-300 dark:border-gray-700 text-gray-900 dark:text-white text-[13px] placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/30 transition-all resize-y font-mono leading-relaxed"
              />
            </div>

            {/* Tags + Keywords */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-medium text-gray-600 dark:text-gray-400 uppercase tracking-wide mb-2">
                  Tags <span className="text-gray-400 dark:text-gray-600 normal-case tracking-normal">(comma-separated)</span>
                </label>
                <input
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="billing, refund, faq"
                  className="w-full px-3 py-2.5 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-300 dark:border-gray-700 text-gray-900 dark:text-white text-[13px] placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/30 transition-all"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-gray-600 dark:text-gray-400 uppercase tracking-wide mb-2">
                  Keywords <span className="text-gray-400 dark:text-gray-600 normal-case tracking-normal">(comma-separated)</span>
                </label>
                <input
                  type="text"
                  value={keywordsInput}
                  onChange={(e) => setKeywordsInput(e.target.value)}
                  placeholder="refund, payment, chargeback"
                  className="w-full px-3 py-2.5 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-300 dark:border-gray-700 text-gray-900 dark:text-white text-[13px] placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/30 transition-all"
                />
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 pt-2 border-t border-gray-100 dark:border-gray-800">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-[13px] font-medium text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-emerald-500 text-white text-[13px] font-semibold hover:bg-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-md shadow-emerald-500/20"
              >
                {saving ? 'Saving…' : isNew ? 'Create Article' : 'Save Changes'}
              </button>
            </div>
          </form>
        )}
      </motion.div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════════════
   MAIN PAGE
   ══════════════════════════════════════════════════════════════════════════ */

export default function KnowledgePage() {
  return (
    <React.Suspense fallback={<div className="flex items-center justify-center py-16"><div className="w-8 h-8 border-2 border-emerald-200 dark:border-emerald-500/30 border-t-emerald-500 rounded-full animate-spin" /></div>}>
      <KnowledgePageContent />
    </React.Suspense>
  );
}

function KnowledgePageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [articles, setArticles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [tagFilter, setTagFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const LIMIT = 20;

  // Modal state
  const [modalMode, setModalMode] = useState<'view' | 'edit' | 'create' | null>(null);
  const [selectedArticle, setSelectedArticle] = useState<any>(null);
  const [linkInput, setLinkInput] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);
  const [linkLoading, setLinkLoading] = useState(false);

  // Derived: unique categories and tags from loaded articles
  const categories = useMemo(() => {
    const set = new Set(articles.map((a) => a.category).filter(Boolean));
    return Array.from(set);
  }, [articles]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    articles.forEach((a) => (a.tags || []).forEach((t: string) => set.add(t)));
    return Array.from(set);
  }, [articles]);

  const loadArticles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (categoryFilter) params.set('category', categoryFilter);
      if (tagFilter) params.set('tag', tagFilter);
      if (statusFilter) params.set('status', statusFilter);
      params.set('page', String(page));
      params.set('limit', String(LIMIT));

      const data = await api.get(`/knowledge?${params.toString()}`);
      setArticles(data.rows || []);
      setTotal(data.total || (data.rows || []).length);
    } catch (err: any) {
      setError(err.message || 'Failed to load articles');
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, tagFilter, statusFilter, page]);

  useEffect(() => { loadArticles(); }, [loadArticles]);
  useEffect(() => { setPage(1); }, [search, categoryFilter, tagFilter, statusFilter]);

  const handleDelete = async (id: string) => {
    if (!confirm('Archive this article? It will be soft-deleted (status=archived).')) return;
    try {
      await api.delete(`/knowledge/${id}`);
      loadArticles();
    } catch (err: any) {
      console.error('Failed to archive article:', err);
    }
  };

  const openView = (article: any) => { setSelectedArticle(article); setModalMode('view'); };
  const openEdit = (article: any) => { setSelectedArticle(article); setModalMode('edit'); };
  const openCreate = () => { setSelectedArticle(null); setModalMode('create'); };

  // Deep-link: if ?id= is in the URL, fetch and open that article
  useEffect(() => {
    const articleId = searchParams.get('id');
    if (!articleId || modalMode) return;
    (async () => {
      setLinkLoading(true);
      setLinkError(null);
      try {
        const data = await api.get(`/knowledge/${articleId}`);
        setSelectedArticle(data);
        setModalMode('view');
      } catch (err: any) {
        setLinkError(err.message || 'Article not found');
      } finally {
        setLinkLoading(false);
      }
    })();
  }, [searchParams, modalMode]);

  // Retrieve article from pasted link or ID
  const handleRetrieveByLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkInput.trim()) return;
    setLinkLoading(true);
    setLinkError(null);
    try {
      // Extract ID from pasted URL or use raw ID
      let id = linkInput.trim();
      const urlMatch = id.match(/[?&]id=([^&\s]+)/);
      if (urlMatch) id = urlMatch[1];
      else if (id.includes('/knowledge/')) id = id.split('/knowledge/')[1];

      const data = await api.get(`/knowledge/${id}`);
      setSelectedArticle(data);
      setModalMode('view');
      setLinkInput('');
      // Update URL so it's shareable
      router.push(`/knowledge?id=${id}`);
    } catch (err: any) {
      setLinkError(err.message || 'Article not found — check the link or ID');
    } finally {
      setLinkLoading(false);
    }
  };

  // Copy article link to clipboard
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copyArticleLink = (id: string) => {
    const url = `${window.location.origin}/knowledge?id=${id}`;
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-6">
      {/* ── Header ──────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500 flex items-center justify-center shadow-lg shadow-emerald-500/20 flex-shrink-0">
            <BookOpen className="w-5 h-5 text-white" strokeWidth={2} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white tracking-tight">Knowledge Base</h1>
            <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">Create and manage articles for agent assist and self-service</p>
          </div>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 text-white text-[13px] font-semibold shadow-lg shadow-emerald-500/20 hover:bg-emerald-600 transition-colors"
        >
          <Plus className="w-4 h-4" /> New Article
        </button>
      </div>

      {/* ── Retrieve by Link / ID ────────────────────────────────────── */}
      <form onSubmit={handleRetrieveByLink} className="flex items-center gap-2">
        <div className="relative flex-1">
          <Link2 className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 dark:text-gray-500" />
          <input
            type="text"
            value={linkInput}
            onChange={(e) => setLinkInput(e.target.value)}
            placeholder="Paste article link or ID (e.g. /knowledge?id=abc123 or abc123)…"
            className="w-full pl-8 pr-3 py-2 rounded-lg bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 text-gray-900 dark:text-white text-[12px] placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/30 transition-all"
          />
        </div>
        <button
          type="submit"
          disabled={linkLoading || !linkInput.trim()}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500 text-white text-[12px] font-semibold hover:bg-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
        >
          {linkLoading ? (
            <><div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Loading…</>
          ) : (
            <><Download className="w-3.5 h-3.5" /> Retrieve</>
          )}
        </button>
      </form>
      {linkError && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 text-red-600 dark:text-red-400 text-[12px]">
          <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" /> {linkError}
        </div>
      )}

      {/* ── Filters ────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-gray-400 dark:text-gray-500" />
          <span className="text-[12px] text-gray-500 dark:text-gray-400 font-medium">Filters:</span>
        </div>

        {/* Search */}
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 dark:text-gray-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search articles…"
            className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 text-gray-900 dark:text-white text-[12px] placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/30 transition-all"
          />
        </div>

        {/* Category filter */}
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-1.5 rounded-lg bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 text-gray-900 dark:text-white text-[12px] focus:outline-none focus:border-emerald-500 transition-colors"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>

        {/* Tag filter */}
        <select
          value={tagFilter}
          onChange={(e) => setTagFilter(e.target.value)}
          className="px-3 py-1.5 rounded-lg bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 text-gray-900 dark:text-white text-[12px] focus:outline-none focus:border-emerald-500 transition-colors"
        >
          <option value="">All Tags</option>
          {allTags.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>

        {/* Status filter */}
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-1.5 rounded-lg bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 text-gray-900 dark:text-white text-[12px] focus:outline-none focus:border-emerald-500 transition-colors"
        >
          <option value="">All Statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {/* ── Error ───────────────────────────────────────────────────── */}
      {error && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 text-red-600 dark:text-red-400 text-sm">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span className="flex-1">{error}</span>
          <button
            onClick={loadArticles}
            className="px-3 py-1 rounded-lg bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 text-red-600 dark:text-red-400 text-xs font-medium hover:bg-red-100 dark:hover:bg-red-500/20 transition-colors"
          >
            Retry
          </button>
        </div>
      )}

      {/* ── Article Grid ───────────────────────────────────────────── */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="flex flex-col items-center gap-3">
            <div className="w-8 h-8 border-2 border-emerald-200 dark:border-emerald-500/30 border-t-emerald-500 rounded-full animate-spin" />
            <span className="text-[13px] text-gray-400 dark:text-gray-500">Loading articles…</span>
          </div>
        </div>
      ) : articles.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="w-14 h-14 rounded-2xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center mb-3">
            <BookOpen className="w-7 h-7 text-gray-400 dark:text-gray-500" />
          </div>
          <p className="text-[14px] font-medium text-gray-600 dark:text-gray-400">No articles found</p>
          <p className="text-[12px] text-gray-400 dark:text-gray-500 mt-1">Create your first knowledge base article to get started</p>
          <button
            onClick={openCreate}
            className="mt-4 px-4 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-semibold hover:bg-emerald-100 dark:hover:bg-emerald-500/20 transition-colors"
          >
            Create Article
          </button>
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {articles.map((article, i) => {
              const sc = STATUS_CONFIG[article.status as keyof typeof STATUS_CONFIG] || STATUS_CONFIG.draft;
              return (
                <motion.div
                  key={article.id}
                  layout
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: i * 0.05 }}
                  className="rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 overflow-hidden hover:border-gray-300 dark:hover:border-gray-700 transition-colors group"
                >
                  <div
                    className="p-4 space-y-3 cursor-pointer"
                    onClick={() => openView(article)}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-[14px] font-semibold text-gray-900 dark:text-white truncate flex-1">{article.title}</h3>
                      <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9px] font-semibold border flex-shrink-0 ${statusClasses(article.status)}`}>
                        <sc.icon className="w-2.5 h-2.5" /> {sc.label}
                      </span>
                    </div>

                    <p className="text-[12px] text-gray-600 dark:text-gray-400 leading-relaxed line-clamp-3">{excerpt(article.content)}</p>

                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-[10px] font-medium text-gray-500 dark:text-gray-400">
                        <Layers className="w-2.5 h-2.5" /> {article.category}
                      </span>
                      {(article.tags || []).slice(0, 2).map((t: string) => (
                        <span key={t} className="px-1.5 py-0.5 rounded-md bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/20 text-[10px] font-medium text-blue-600 dark:text-blue-400">
                          {t}
                        </span>
                      ))}
                      {(article.tags || []).length > 2 && (
                        <span className="text-[10px] text-gray-400 dark:text-gray-500">+{article.tags.length - 2}</span>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-gray-800">
                      <div className="flex items-center gap-3 text-[10px] text-gray-400 dark:text-gray-500">
                        <span className="flex items-center gap-1">
                          <Eye className="w-3 h-3" /> {article.viewCount || 0}
                        </span>
                        <span>{formatDate(article.updatedAt)}</span>
                      </div>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={(e) => { e.stopPropagation(); copyArticleLink(article.id); }}
                          className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-400 dark:text-gray-500 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors"
                          title="Copy link"
                        >
                          {copiedId === article.id ? <CheckCircle className="w-3.5 h-3.5 text-emerald-500" /> : <Link2 className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); openEdit(article); }}
                          className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-400 dark:text-gray-500 hover:text-gray-900 dark:hover:text-white transition-colors"
                          title="Edit"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); handleDelete(article.id); }}
                          className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-500/10 text-gray-400 dark:text-gray-500 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                          title="Archive"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>

          {/* Pagination */}
          {total > LIMIT && (
            <div className="flex items-center justify-between px-1 py-3">
              <span className="text-[11px] text-gray-400 dark:text-gray-500">{total} article{total !== 1 ? 's' : ''}</span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="px-3 py-1 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 text-[11px] font-medium disabled:opacity-30 hover:text-gray-900 dark:hover:text-white transition-colors"
                >
                  Prev
                </button>
                <span className="text-[11px] text-gray-400 dark:text-gray-500 tabular-nums">Page {page}</span>
                <button
                  onClick={() => setPage((p) => p + 1)}
                  disabled={page * LIMIT >= total}
                  className="px-3 py-1 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 text-[11px] font-medium disabled:opacity-30 hover:text-gray-900 dark:hover:text-white transition-colors"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* ── Modal ──────────────────────────────────────────────────── */}
      <AnimatePresence>
        {modalMode && (
          <ArticleModal
            article={selectedArticle}
            mode={modalMode}
            onClose={() => { setModalMode(null); setSelectedArticle(null); }}
            onSaved={() => { setModalMode(null); setSelectedArticle(null); loadArticles(); }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
