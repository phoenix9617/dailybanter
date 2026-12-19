"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getPostPath } from "@/lib/post-url";
import { parsePostTags } from "@/lib/tags";
import {
  ArrowBigUp,
  ArrowBigDown,
  MessageSquare,
  Plus,
  Flame,
  Clock,
  TrendingUp,
  Zap,
  Hash,
  Search,
  Share2,
  EyeOff,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  ExternalLink,
  X,
  ShieldOff,
  Send,
  LogIn,
  LogOut,
  Image as ImageIcon,
  UserCheck,
  Award,
  Pencil,
  Trash2,
  Bookmark,
  Tag,
  Repeat2,
  BarChart3,
  Bell,
  UserPlus,
  Check,
  Lock,
  Unlock,
  AlertTriangle,
  Compass,
  Home,
} from "lucide-react";
import { CATEGORY_TAGS, inferCategoryTag } from "@/lib/categories";

type VoteDirection = 1 | -1 | 0;
type SortOption = "hot" | "new" | "top" | "controversial";
type CommentSortOption = "best" | "top" | "new" | "controversial";

interface CommentNode {
  id: string;
  author: string;
  authorFlair?: string;
  body: string;
  createdAt: number;
  editedAt?: number;
  upvotes: number;
  downvotes: number;
  userVote: VoteDirection;
  replies: CommentNode[];
}

interface PollOptionView {
  id: string;
  text: string;
  votes: number;
}

interface PollView {
  totalVotes: number;
  userVotedOptionId: string | null;
  options: PollOptionView[];
}

function formatLinkLabel(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.replace(/^www\./i, "");
    return host || rawUrl;
  } catch {
    return rawUrl;
  }
}
interface CrosspostSource {
  id: string;
  title: string;
  board: string;
  author: string;
}

interface NotificationItem {
  id: string;
  type: string;
  message: string;
  postId?: string;
  read: boolean;
  createdAt: number;
}

interface Post {
  id: string;
  board: string;
  title: string;
  body: string;
  url?: string;
  imageUrl?: string;
  images: string[];
  flair?: string;
  locked: boolean;
  isSpam: boolean;
  author: string;
  authorFlair?: string;
  createdAt: number;
  editedAt?: number;
  upvotes: number;
  downvotes: number;
  userVote: VoteDirection;
  isSaved: boolean;
  tags: string[];
  crosspostSource?: CrosspostSource;
  poll?: PollView;
  comments: CommentNode[];
}

interface Board {
  slug: string;
  name: string;
  description: string;
}

interface SessionUser {
  id: string;
  username: string;
  flair?: string;
  postRep: number;
  commentRep: number;
  totalRep: number;
}

interface UserProfile {
  username: string;
  flair?: string;
  createdAt: number;
  postRep: number;
  commentRep: number;
  totalRep: number;
  followersCount: number;
  followingCount: number;
  isFollowing: boolean;
  posts: {
    id: string;
    board: string;
    title: string;
    flair?: string;
    createdAt: number;
    rep: number;
    commentCount: number;
  }[];
  comments: {
    id: string;
    postId: string;
    postTitle: string;
    board: string;
    body: string;
    createdAt: number;
    rep: number;
  }[];
}

async function safeJson(res: Response) {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const tokenRegex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|https?:\/\/[^\s]+)/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      parts.push(
        <strong key={`md-${keyIdx++}`} className="font-bold text-white">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      parts.push(
        <em key={`md-${keyIdx++}`} className="italic text-neutral-200">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      parts.push(
        <code
          key={`md-${keyIdx++}`}
          className="px-1.5 py-0.5 rounded bg-[#181C1F] border border-[#282E34] text-[#63C6F7] font-mono text-xs"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith("http://") || token.startsWith("https://")) {
      let label = token;
      try {
        const parsed = new URL(token);
        const compact = `${parsed.hostname}${parsed.pathname && parsed.pathname !== "/" ? "/..." : ""}`;
        if (token.length > 45) {
          label = compact;
        }
      } catch {
        if (token.length > 45) {
          label = `${token.slice(0, 42)}...`;
        }
      }
      parts.push(
        <a
          key={`md-${keyIdx++}`}
          href={token}
          target="_blank"
          rel="noopener noreferrer"
          title={token}
          onClick={(e) => e.stopPropagation()}
          className="text-[#40B9F5] hover:underline break-words"
        >
          {label}
        </a>
      );
    } else {
      parts.push(token);
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts;
}

function MarkdownText({ content, className = "" }: { content: string; className?: string }) {
  const lines = content.split("\n");
  return (
    <div className={`space-y-1.5 ${className}`}>
      {lines.map((line, idx) => {
        if (line.startsWith("> ")) {
          return (
            <blockquote
              key={idx}
              className="border-l-2 border-[#40B9F5]/70 pl-3 py-0.5 text-neutral-300 italic bg-[#0E1113] rounded-r"
            >
              {renderInlineMarkdown(line.slice(2))}
            </blockquote>
          );
        }
        return (
          <p key={idx} className="leading-relaxed break-words">
            {line.length > 0 ? renderInlineMarkdown(line) : <br />}
          </p>
        );
      })}
    </div>
  );
}

function GalleryBox({
  images,
  title,
  maxHeightClass = "max-h-96",
}: {
  images: string[];
  title: string;
  maxHeightClass?: string;
}) {
  const [index, setIndex] = useState(0);
  if (!images || images.length === 0) return null;
  const safeIndex = Math.min(index, images.length - 1);

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="my-2.5 rounded-xl overflow-hidden border border-[#22272B] bg-[#090B0C] relative"
    >
      <img
        src={images[safeIndex]}
        alt={`${title} (${safeIndex + 1}/${images.length})`}
        className={`${maxHeightClass} w-full object-contain`}
      />
      {images.length > 1 && (
        <>
          <button
            type="button"
            onClick={() => setIndex((prev) => (prev - 1 + images.length) % images.length)}
            className="absolute left-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-black/75 hover:bg-black text-white border border-[#2A3036]"
            title="Previous image"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setIndex((prev) => (prev + 1) % images.length)}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-black/75 hover:bg-black text-white border border-[#2A3036]"
            title="Next image"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <div className="absolute bottom-2 right-2 px-2.5 py-0.5 rounded-full bg-black/80 border border-[#2A3036] text-[11px] font-semibold text-neutral-200">
            {safeIndex + 1} / {images.length}
          </div>
        </>
      )}
    </div>
  );
}

function timeAgo(timestamp: number): string {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);
  if (seconds < 60) return `${Math.max(seconds, 1)}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function countAllComments(comments: CommentNode[]): number {
  return comments.reduce((acc, c) => acc + 1 + countAllComments(c.replies), 0);
}

function calculateHotScore(post: Post): number {
  const score = post.upvotes - post.downvotes;
  const order = Math.log10(Math.max(Math.abs(score), 1));
  const sign = score > 0 ? 1 : score < 0 ? -1 : 0;
  const hoursOld = (Date.now() - post.createdAt) / (1000 * 60 * 60);
  return sign * order - hoursOld / 12;
}

function calculateControversialScore(upvotes: number, downvotes: number): number {
  const total = upvotes + downvotes;
  if (total === 0) return 0;
  const balance = Math.min(upvotes, downvotes) / Math.max(upvotes, downvotes, 1);
  return total * balance;
}

function sortCommentTree(comments: CommentNode[], sortMode: CommentSortOption): CommentNode[] {
  const sorted = [...comments].sort((a, b) => {
    const netA = a.upvotes - a.downvotes;
    const netB = b.upvotes - b.downvotes;
    if (sortMode === "new") return b.createdAt - a.createdAt;
    if (sortMode === "top") return netB - netA;
    if (sortMode === "controversial") {
      return (
        calculateControversialScore(b.upvotes, b.downvotes) -
        calculateControversialScore(a.upvotes, a.downvotes)
      );
    }
    const hoursA = (Date.now() - a.createdAt) / (1000 * 60 * 60);
    const hoursB = (Date.now() - b.createdAt) / (1000 * 60 * 60);
    const bestA = netA / Math.pow(hoursA + 2, 0.8);
    const bestB = netB / Math.pow(hoursB + 2, 0.8);
    return bestB - bestA;
  });

  return sorted.map((c) => ({
    ...c,
    replies: sortCommentTree(c.replies, sortMode),
  }));
}

function PollBox({
  postId,
  poll,
  onVoteOption,
}: {
  postId: string;
  poll: PollView;
  onVoteOption: (postId: string, optionId: string, e: React.MouseEvent) => void;
}) {
  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="my-3 p-3 rounded-xl bg-[#0E1113] border border-[#22272B] space-y-2"
    >
      <div className="flex items-center justify-between text-[11px] text-neutral-400">
        <span className="inline-flex items-center gap-1 font-semibold text-[#63C6F7]">
          <BarChart3 className="w-3.5 h-3.5" /> Poll
        </span>
        <span>
          {poll.totalVotes} {poll.totalVotes === 1 ? "vote" : "votes"}
        </span>
      </div>

      <div className="space-y-1.5">
        {poll.options.map((opt) => {
          const pct =
            poll.totalVotes > 0 ? Math.round((opt.votes / poll.totalVotes) * 100) : 0;
          const isSelected = poll.userVotedOptionId === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={(e) => onVoteOption(postId, opt.id, e)}
              className={`w-full relative overflow-hidden rounded-lg border text-left px-3 py-2 text-xs transition-colors ${
                isSelected
                  ? "border-[#40B9F5] bg-[#40B9F5]/15 text-white font-semibold"
                  : "border-[#22272B] bg-[#14181B] hover:border-[#2F363D] text-neutral-200"
              }`}
            >
              <div
                className="absolute inset-y-0 left-0 bg-[#40B9F5]/15 pointer-events-none transition-all"
                style={{ width: `${pct}%` }}
              />
              <div className="relative flex items-center justify-between gap-2">
                <span>{opt.text}</span>
                <span className="text-[11px] text-neutral-400 shrink-0">
                  {pct}% ({opt.votes})
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function CommentItem({
  comment,
  depth = 0,
  currentUsername,
  postLocked,
  onVote,
  onReply,
  onEditComment,
  onDeleteComment,
  onOpenUser,
}: {
  comment: CommentNode;
  depth?: number;
  currentUsername?: string;
  postLocked?: boolean;
  onVote: (commentId: string, dir: 1 | -1) => void;
  onReply: (parentId: string, body: string) => Promise<boolean>;
  onEditComment: (commentId: string, body: string) => Promise<boolean>;
  onDeleteComment: (commentId: string) => Promise<boolean>;
  onOpenUser: (username: string) => void;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState(comment.body);
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const isOwner = Boolean(currentUsername && currentUsername === comment.author);
  const netScore = comment.upvotes - comment.downvotes;

  const handleReplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim() || submitting || postLocked) return;
    setSubmitting(true);
    const ok = await onReply(comment.id, replyText.trim());
    setSubmitting(false);
    if (ok) {
      setReplyText("");
      setReplyOpen(false);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editText.trim() || savingEdit) return;
    setSavingEdit(true);
    const ok = await onEditComment(comment.id, editText.trim());
    setSavingEdit(false);
    if (ok) setEditing(false);
  };

  const handleConfirmDelete = async () => {
    const ok = await onDeleteComment(comment.id);
    if (ok) setConfirmDelete(false);
  };

  return (
    <div
      className={`${
        depth > 0
          ? "ml-3 sm:ml-5 pl-3 border-l border-[#24292E] hover:border-[#40B9F5]/60 transition-colors"
          : ""
      } mt-3`}
    >
      <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-400">
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="text-neutral-500 hover:text-neutral-200 flex items-center"
        >
          {collapsed ? (
            <ChevronRight className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
        </button>
        <button
          onClick={() => onOpenUser(comment.author)}
          className="font-semibold text-neutral-200 hover:text-[#40B9F5] hover:underline"
        >
          u/{comment.author}
        </button>
        {comment.authorFlair && (
          <span className="px-1.5 py-0.5 rounded bg-[#181C1F] text-[#63C6F7] text-[10px] font-medium">
            {comment.authorFlair}
          </span>
        )}
        <span>•</span>
        <span>{timeAgo(comment.createdAt)}</span>
        {comment.editedAt && <span className="text-neutral-500 italic">(edited)</span>}
        {collapsed && (
          <span className="text-neutral-500 italic">
            ({1 + countAllComments(comment.replies)} hidden)
          </span>
        )}
      </div>

      {!collapsed && (
        <>
          {editing ? (
            <form onSubmit={handleEditSubmit} className="mt-2 space-y-2 max-w-xl">
              <textarea
                rows={2}
                value={editText}
                onChange={(e) => setEditText(e.target.value)}
                className="w-full bg-[#14181B] border border-[#2A3036] rounded-lg p-2.5 text-sm text-neutral-100 focus:outline-none focus:border-[#40B9F5]"
                autoFocus
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-3 py-1 bg-[#40B9F5] hover:bg-[#27A6E6] disabled:opacity-50 text-black text-xs font-semibold rounded-full"
                >
                  {savingEdit ? "Saving..." : "Save"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(false);
                    setEditText(comment.body);
                  }}
                  className="px-3 py-1 bg-[#181C1F] hover:bg-[#22272B] text-neutral-300 text-xs rounded-full"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <MarkdownText content={comment.body} className="text-sm text-neutral-200 mt-1.5" />
          )}

          <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-neutral-400">
            <div className="inline-flex items-center gap-1 bg-[#181C1F] rounded-full px-1.5 py-0.5">
              <button
                onClick={() => onVote(comment.id, 1)}
                className={`p-0.5 rounded-full hover:bg-[#24292E] ${
                  comment.userVote === 1 ? "text-[#40B9F5]" : "text-neutral-400"
                }`}
              >
                <ArrowBigUp className="w-4 h-4 fill-current" />
              </button>
              <span
                className={`font-semibold px-0.5 ${
                  comment.userVote === 1
                    ? "text-[#40B9F5]"
                    : comment.userVote === -1
                    ? "text-indigo-400"
                    : "text-neutral-200"
                }`}
              >
                {netScore}
              </span>
              <button
                onClick={() => onVote(comment.id, -1)}
                className={`p-0.5 rounded-full hover:bg-[#24292E] ${
                  comment.userVote === -1 ? "text-indigo-400" : "text-neutral-400"
                }`}
              >
                <ArrowBigDown className="w-4 h-4 fill-current" />
              </button>
            </div>

            {!postLocked && (
              <button
                onClick={() => setReplyOpen(!replyOpen)}
                className="flex items-center gap-1 hover:text-neutral-200 py-1 px-2.5 rounded-full bg-[#181C1F] hover:bg-[#22272B]"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                Reply
              </button>
            )}

            {isOwner && !confirmDelete && (
              <>
                <button
                  onClick={() => {
                    setEditText(comment.body);
                    setEditing(!editing);
                  }}
                  className="flex items-center gap-1 hover:text-[#63C6F7] py-1 px-2 rounded-full hover:bg-[#181C1F]"
                >
                  <Pencil className="w-3 h-3" />
                  Edit
                </button>
                <button
                  onClick={() => setConfirmDelete(true)}
                  className="flex items-center gap-1 hover:text-red-400 py-1 px-2 rounded-full hover:bg-[#181C1F]"
                >
                  <Trash2 className="w-3 h-3" />
                  Delete
                </button>
              </>
            )}

            {isOwner && confirmDelete && (
              <div className="flex items-center gap-2 bg-red-500/10 border border-red-500/30 rounded-full px-2.5 py-0.5">
                <span className="text-red-300">Delete comment?</span>
                <button
                  onClick={handleConfirmDelete}
                  className="text-red-400 hover:text-red-300 font-semibold"
                >
                  Yes
                </button>
                <button
                  onClick={() => setConfirmDelete(false)}
                  className="text-neutral-400 hover:text-neutral-200"
                >
                  No
                </button>
              </div>
            )}
          </div>

          {replyOpen && !postLocked && (
            <form onSubmit={handleReplySubmit} className="mt-2.5 space-y-2 max-w-xl">
              <textarea
                rows={2}
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Write a reply (**bold**, *italic*, `code`, > quote)..."
                className="w-full bg-[#14181B] border border-[#2A3036] rounded-xl p-2.5 text-sm text-neutral-100 focus:outline-none focus:border-[#40B9F5]"
                autoFocus
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-3 py-1 bg-[#40B9F5] hover:bg-[#27A6E6] disabled:opacity-50 text-black text-xs font-semibold rounded-full flex items-center gap-1"
                >
                  <Send className="w-3 h-3" /> {submitting ? "Posting..." : "Post Reply"}
                </button>
                <button
                  type="button"
                  onClick={() => setReplyOpen(false)}
                  className="px-3 py-1 bg-[#181C1F] hover:bg-[#22272B] text-neutral-300 text-xs rounded-full"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {comment.replies.length > 0 && (
            <div className="mt-1">
              {comment.replies.map((reply) => (
                <CommentItem
                  key={reply.id}
                  comment={reply}
                  depth={depth + 1}
                  currentUsername={currentUsername}
                  postLocked={postLocked}
                  onVote={onVote}
                  onReply={onReply}
                  onEditComment={onEditComment}
                  onDeleteComment={onDeleteComment}
                  onOpenUser={onOpenUser}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function DailyBanterApp() {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [boards, setBoards] = useState<Board[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [followingList, setFollowingList] = useState<string[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isInboxOpen, setIsInboxOpen] = useState(false);
  const [recentPostIds, setRecentPostIds] = useState<string[]>([]);

  const [loading, setLoading] = useState(true);
  const [bannerError, setBannerError] = useState("");

  const [activeBoard, setActiveBoard] = useState<string>("all");
  const [feedMode, setFeedMode] = useState<"default" | "saved" | "following" | "spam">("default");
  const [sortBy, setSortBy] = useState<SortOption>("hot");
  const [commentSortBy, setCommentSortBy] = useState<CommentSortOption>("best");
  const [searchQuery, setSearchQuery] = useState("");
  const [mutedTags, setMutedTags] = useState<string[]>([]);
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeletePostId, setConfirmDeletePostId] = useState<string | null>(null);
  const [deepLinkApplied, setDeepLinkApplied] = useState(false);

  useEffect(() => {
    if (deepLinkApplied || loading || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const pathMatch = window.location.pathname.match(/^\/r\/([^/]+)\/?$/i);
    const pathBoard = pathMatch ? decodeURIComponent(pathMatch[1]).trim().toLowerCase() : null;
    const boardParam = (params.get("board") || pathBoard || "").trim().toLowerCase() || null;
    const postParam = params.get("post");

    if (boardParam && boards.some((b) => b.slug === boardParam)) {
      setActiveBoard(boardParam);
      setFeedMode("default");
      setActiveProfile(null);
    }

    if (postParam && posts.some((p) => p.id === postParam)) {
      setActiveProfile(null);
      setSelectedPostId(postParam);
    }

    setDeepLinkApplied(true);
  }, [deepLinkApplied, loading, boards, posts]);

  const [activeProfile, setActiveProfile] = useState<UserProfile | null>(null);
  const [profileTab, setProfileTab] = useState<"overview" | "posts" | "comments" | "saved">("overview");
  const [profileFlairInput, setProfileFlairInput] = useState("");
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsFlairInput, setSettingsFlairInput] = useState("");
  const [settingsStatus, setSettingsStatus] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);
  const [savingFlair, setSavingFlair] = useState(false);

  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register">("register");
  const [authUsername, setAuthUsername] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authError, setAuthError] = useState("");

  const [isCreatePostOpen, setIsCreatePostOpen] = useState(false);
  const [isCreateBoardOpen, setIsCreateBoardOpen] = useState(false);

  const [crosspostSource, setCrosspostSource] = useState<Post | null>(null);
  const [newPostBoard, setNewPostBoard] = useState("general");
  const [boardSearchQuery, setBoardSearchQuery] = useState("");
  const [isBoardDropdownOpen, setIsBoardDropdownOpen] = useState(false);
  const [favoriteBoardSlugs, setFavoriteBoardSlugs] = useState<string[]>(() => {
    if (typeof window === "undefined") return ["open-floor"];
    try {
      const raw = window.localStorage.getItem("dailybanter_favorite_boards");
      const parsed = raw ? JSON.parse(raw) : null;
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : ["open-floor"];
    } catch {
      return ["open-floor"];
    }
  });
  const toggleFavoriteBoard = (slug: string) => {
    setFavoriteBoardSlugs((prev) => {
      const exists = prev.includes(slug);
      const next = exists ? prev.filter((s) => s !== slug) : [slug, ...prev];
      try { window.localStorage.setItem("dailybanter_favorite_boards", JSON.stringify(next)); } catch {}
      return next;
    });
  };
  const [newPostTitle, setNewPostTitle] = useState("");
  const [newPostBody, setNewPostBody] = useState("");
  const [newPostUrl, setNewPostUrl] = useState("");
  const [loadingLinkPreview, setLoadingLinkPreview] = useState(false);
  const [lastPreviewedUrl, setLastPreviewedUrl] = useState("");
  const [linkPreviewImageUrl, setLinkPreviewImageUrl] = useState("");
  const [linkPreviewStatus, setLinkPreviewStatus] = useState("");
  const fetchLinkPreview = async (rawUrl: string) => {
    const trimmed = rawUrl.trim();
    if (!/^https?:\/\//i.test(trimmed)) return;
    if (trimmed === lastPreviewedUrl && (newPostTitle.trim() || linkPreviewImageUrl)) return;
    setLoadingLinkPreview(true);
    setLinkPreviewStatus("Fetching link preview...");
    try {
      const res = await fetch(`/api/link-preview?url=${encodeURIComponent(trimmed)}`);
      if (!res.ok) {
        setLinkPreviewStatus("Could not auto-fill (site may block bots).");
        return;
      }
      const data = await res.json();
      setLastPreviewedUrl(trimmed);
      if (data.title && !newPostTitle.trim()) {
        setNewPostTitle(String(data.title));
      }
      if (data.description && !newPostBody.trim()) {
        setNewPostBody(String(data.description));
      }
      if (data.imageUrl && /^https?:\/\//i.test(String(data.imageUrl))) {
        setLinkPreviewImageUrl(String(data.imageUrl));
        setLinkPreviewStatus("Preview & image loaded.");
      } else {
        setLinkPreviewImageUrl("");
        setLastPreviewedUrl("");
        setLinkPreviewStatus("");
        setLinkPreviewStatus(data.title ? "Preview loaded (no image)." : "No metadata found.");
      }
    } catch {
      setLinkPreviewStatus("Could not auto-fill (request failed).");
    } finally {
      setLoadingLinkPreview(false);
    }
  };
  const [newPostFlair, setNewPostFlair] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [newPostCategory, setNewPostCategory] = useState<string>("news");
  const [newPostTags, setNewPostTags] = useState("");
  const [pollOptionsInput, setPollOptionsInput] = useState<string[]>(["", ""]);
  const [newPostImages, setNewPostImages] = useState<File[]>([]);
  const [postFormError, setPostFormError] = useState("");
  const [publishing, setPublishing] = useState(false);

  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editPostTitle, setEditPostTitle] = useState("");
  const [editPostBody, setEditPostBody] = useState("");
  const [editPostUrl, setEditPostUrl] = useState("");
  const [editPostFlair, setEditPostFlair] = useState("");
  const [editPostTags, setEditPostTags] = useState("");
  const [editExistingImages, setEditExistingImages] = useState<string[]>([]);
  const [editNewImageFiles, setEditNewImageFiles] = useState<File[]>([]);
  const [editPostError, setEditPostError] = useState("");
  const [savingPostEdit, setSavingPostEdit] = useState(false);

  const [newBoardSlug, setNewBoardSlug] = useState("");
  const [newBoardDesc, setNewBoardDesc] = useState("");
  const [boardFormError, setBoardFormError] = useState("");
  const [rootCommentText, setRootCommentText] = useState("");

  const refreshData = useCallback(async () => {
    try {
      const [authRes, boardsRes, postsRes, notifRes] = await Promise.all([
        fetch("/api/auth"),
        fetch("/api/boards"),
        fetch("/api/posts"),
        fetch("/api/notifications"),
      ]);
      const authData = await safeJson(authRes);
      const boardsData = await safeJson(boardsRes);
      const postsData = await safeJson(postsRes);
      const notifData = await safeJson(notifRes);

      setUser(authData.user || null);
      setBoards(boardsData.boards || []);
      setPosts(postsData.posts || []);
      setFollowingList(postsData.following || []);
      setNotifications(notifData.notifications || []);
      setUnreadCount(notifData.unreadCount || 0);
    } catch (err) {
      console.error("Failed to fetch data:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshData();
    try {
      const savedMuted = localStorage.getItem("db_muted_tags");
      if (savedMuted) setMutedTags(JSON.parse(savedMuted));
      const savedRecent = localStorage.getItem("db_recent_posts");
      if (savedRecent) setRecentPostIds(JSON.parse(savedRecent));
      const params = new URLSearchParams(window.location.search);
      const deepPost = params.get("post");
      if (deepPost) setSelectedPostId(deepPost);
    } catch {}
  }, [refreshData]);

  useEffect(() => {
    try {
      localStorage.setItem("db_muted_tags", JSON.stringify(mutedTags));
    } catch {}
  }, [mutedTags]);

  useEffect(() => {
    try {
      localStorage.setItem("db_recent_posts", JSON.stringify(recentPostIds.slice(0, 8)));
    } catch {}
  }, [recentPostIds]);

  const openPostThread = useCallback(
    (postId: string, e?: React.MouseEvent) => {
      if (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
      }
      setRecentPostIds((prev) => [postId, ...prev.filter((id) => id !== postId)].slice(0, 8));
      const target = posts.find((item) => item.id === postId);
      if (target) {
        if (typeof window !== "undefined") {
          sessionStorage.setItem("dailybanter_feed_scroll", String(window.scrollY));
        }
        router.push(getPostPath({ id: target.id, boardSlug: target.board, title: target.title }));
      }
    },
    [posts, router]
  );

  const handleModeratePost = async (
    postId: string,
    patch: { locked?: boolean; isSpam?: boolean },
    e?: React.MouseEvent
  ) => {
    if (e) e.stopPropagation();
    setBannerError("");
    if (!requireAuth()) return;

    const res = await fetch(`/api/posts/${encodeURIComponent(postId)}/moderate`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const data = await safeJson(res);
    if (!res.ok) {
      setBannerError(data.error || "Failed to update post moderation.");
      return;
    }
    await refreshData();
  };

  const openUserProfile = async (username: string) => {
    const res = await fetch(`/api/users/${encodeURIComponent(username)}`);
    if (!res.ok) return;
    const data = await safeJson(res);
    if (!data.profile) return;
    setProfileTab("overview");
    setProfileFlairInput(data.profile.flair || "");
    setActiveProfile(data.profile);
  };

  const handleToggleFollow = async (username: string) => {
    setBannerError("");
    if (!requireAuth()) return;
    const res = await fetch("/api/follow", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username }),
    });
    const data = await safeJson(res);
    if (!res.ok) {
      setBannerError(data.error || "Failed to update follow status.");
      return;
    }
    await openUserProfile(username);
    await refreshData();
  };

  const handleMarkAllRead = async () => {
    if (!user) return;
    await fetch("/api/notifications", { method: "PATCH" });
    await refreshData();
  };

  const handleSaveUserFlair = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProfile || !user || user.username !== activeProfile.username || savingFlair) return;
    setSavingFlair(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ flair: profileFlairInput.trim() }),
      });
      const data = await safeJson(res);
      if (res.ok) {
        setActiveProfile({ ...activeProfile, flair: data.flair });
        await refreshData();
      }
    } finally {
      setSavingFlair(false);
    }
  };

  const requireAuth = () => {
    if (!user) {
      setAuthError("");
      setIsAuthOpen(true);
      return false;
    }
    return true;
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: authMode,
        username: authUsername,
        email: authEmail,
        password: authPassword,
      }),
    });
    const data = await safeJson(res);
    if (!res.ok) {
      setAuthError(data.error || "Authentication failed.");
      return;
    }
    setUser(data.user);
    setAuthUsername("");
    setAuthEmail("");
    setAuthPassword("");
    setIsAuthOpen(false);
    await refreshData();
  };

  const handleLogout = async () => {
    await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    });
    setUser(null);
    setFeedMode("default");
    setIsInboxOpen(false);
    setEditingPostId(null);
    setConfirmDeletePostId(null);
    await refreshData();
  };

  const handleToggleSavePost = async (postId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setBannerError("");
    if (!requireAuth()) return;

    const res = await fetch("/api/saved", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ postId }),
    });
    const data = await safeJson(res);
    if (!res.ok) {
      setBannerError(data.error || "Failed to save post.");
      return;
    }
    await refreshData();
  };

  const handlePollVote = async (postId: string, optionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setBannerError("");
    if (!requireAuth()) return;

    const res = await fetch("/api/polls/vote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ postId, optionId }),
    });
    const data = await safeJson(res);
    if (!res.ok) {
      setBannerError(data.error || "Failed to record poll vote.");
      return;
    }
    await refreshData();
  };

  const openCrosspostModal = (post: Post, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!requireAuth()) return;
    setPostFormError("");
    setCrosspostSource(post);
    const defaultTarget = boards.find((b) => b.slug !== post.board)?.slug || post.board;
    setNewPostBoard(defaultTarget);
    setNewPostTitle(post.title);
    setNewPostBody("");
    setNewPostUrl(post.url || "");
    setNewPostFlair(post.flair || "");
    setNewPostTags(post.tags.join(", "));
    setPollOptionsInput(["", ""]);
    setNewPostImages([]);
    setIsCreatePostOpen(true);
  };

  const handleVote = async (
    targetType: "post" | "comment",
    targetId: string,
    direction: 1 | -1,
    e?: React.MouseEvent
  ) => {
    if (e) e.stopPropagation();
    if (!requireAuth()) return;

    await fetch("/api/vote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetType, targetId, direction }),
    });
    await refreshData();
  };

  const handleAddRootComment = async (e: React.FormEvent) => {
    e.preventDefault();
    setBannerError("");
    if (!requireAuth() || !selectedPostId || !rootCommentText.trim()) return;

    const res = await fetch("/api/comments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        postId: selectedPostId,
        body: rootCommentText.trim(),
      }),
    });
    if (!res.ok) {
      const errData = await safeJson(res);
      setBannerError(errData.error || "Could not post comment.");
      return;
    }
    setRootCommentText("");
    await refreshData();
  };

  const handleAddReply = async (parentId: string, body: string): Promise<boolean> => {
    setBannerError("");
    if (!requireAuth() || !selectedPostId) return false;

    const res = await fetch("/api/comments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        postId: selectedPostId,
        parentId,
        body,
      }),
    });
    if (!res.ok) {
      const errData = await safeJson(res);
      setBannerError(errData.error || "Could not post reply.");
      return false;
    }
    await refreshData();
    return true;
  };

  const handleEditComment = async (commentId: string, body: string): Promise<boolean> => {
    setBannerError("");
    if (!requireAuth()) return false;
    const res = await fetch(`/api/comments/${encodeURIComponent(commentId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body }),
    });
    if (!res.ok) {
      const errData = await safeJson(res);
      setBannerError(errData.error || "Could not edit comment.");
      return false;
    }
    await refreshData();
    return true;
  };

  const handleDeleteComment = async (commentId: string): Promise<boolean> => {
    setBannerError("");
    if (!requireAuth()) return false;
    const res = await fetch(`/api/comments/${encodeURIComponent(commentId)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const errData = await safeJson(res);
      setBannerError(errData.error || "Could not delete comment.");
      return false;
    }
    await refreshData();
    return true;
  };

  const startEditingPost = (post: Post, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setEditPostError("");
    setEditingPostId(post.id);
    setEditPostTitle(post.title);
    setEditPostBody(post.body);
    setEditPostUrl(post.url || "");
    setEditPostFlair(post.flair || "");
    setEditPostTags(post.tags.join(", "));
    setEditExistingImages(post.images || (post.imageUrl ? [post.imageUrl] : []));
    setEditNewImageFiles([]);
  };

  const uploadSingleImage = async (file: File): Promise<{ url?: string; error?: string }> => {
    const formData = new FormData();
    formData.append("file", file);
    const upRes = await fetch("/api/upload", {
      method: "POST",
      body: formData,
    });
    const upData = await safeJson(upRes);
    if (!upRes.ok) {
      return { error: upData.error || "Image upload failed." };
    }
    return { url: upData.imageUrl };
  };

  const handleSavePostEdit = async (e: React.FormEvent, postId: string) => {
    e.preventDefault();
    setEditPostError("");
    if (!requireAuth() || !editPostTitle.trim() || savingPostEdit) return;
    setSavingPostEdit(true);

    try {
      const uploadedUrls: string[] = [...editExistingImages];
      for (const file of editNewImageFiles) {
        const res = await uploadSingleImage(file);
        if (res.error || !res.url) {
          setEditPostError(res.error || "Image upload failed.");
          return;
        }
        uploadedUrls.push(res.url);
      }

      const res = await fetch(`/api/posts/${encodeURIComponent(postId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editPostTitle.trim(),
          body: editPostBody.trim(),
          url: editPostUrl.trim(),
          flair: editPostFlair.trim(),
          imageUrls: uploadedUrls,
          removeImage: uploadedUrls.length === 0,
          tags: editPostTags,
        }),
      });
      const data = await safeJson(res);
      if (!res.ok) {
        setEditPostError(data.error || "Failed to update post.");
        return;
      }
      setEditingPostId(null);
      setEditExistingImages([]);
      setEditNewImageFiles([]);
      await refreshData();
    } finally {
      setSavingPostEdit(false);
    }
  };

  const handleDeletePost = async (postId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setBannerError("");
    if (!requireAuth()) return;

    const res = await fetch(`/api/posts/${encodeURIComponent(postId)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const errData = await safeJson(res);
      setBannerError(errData.error || "Failed to delete post.");
      return;
    }
    setConfirmDeletePostId(null);
    if (selectedPostId === postId) {
      setSelectedPostId(null);
                setActiveProfile(null);
                setActiveProfile(null);
    }
    if (editingPostId === postId) {
      setEditingPostId(null);
    }
    await refreshData();
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setPostFormError("");
    if (!requireAuth() || !newPostTitle.trim() || publishing) return;
    setPublishing(true);

    try {
      const uploadedUrls: string[] = [];
      for (const file of newPostImages.slice(0, 8)) {
        const res = await uploadSingleImage(file);
        if (res.error || !res.url) {
          setPostFormError(res.error || "Image upload failed.");
          return;
        }
        uploadedUrls.push(res.url);
      }

      const parsedTags = newPostTags
        .split(",")
        .map((t) => t.trim().toLowerCase().replace(/^#/, ""))
        .filter(Boolean);

      const cleanPollOptions = pollOptionsInput
        .map((o) => o.trim())
        .filter(Boolean);

      const res = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          boardSlug: newPostBoard,
          title: newPostTitle.trim(),
          body: newPostBody.trim(),
          url: newPostUrl.trim() || undefined,
          flair: newPostFlair.trim() || undefined,
          imageUrl: uploadedUrls[0] || linkPreviewImageUrl || undefined,
          imageUrls: uploadedUrls.length > 0 ? uploadedUrls : (linkPreviewImageUrl ? [linkPreviewImageUrl] : undefined),
          category: newPostCategory,
          tags: [newPostCategory, ...parsedTags.filter((t) => t !== newPostCategory)],
          pollOptions: cleanPollOptions.length >= 2 ? cleanPollOptions : undefined,
          crosspostOfId: crosspostSource ? crosspostSource.id : undefined,
        }),
      });
      const data = await safeJson(res);
      if (res.ok) {
        setNewPostTitle("");
        setNewPostBody("");
        setNewPostUrl("");
        setLinkPreviewImageUrl("");
        setNewPostFlair("");
        setNewPostCategory("news");
        setNewPostTags("");
        setPollOptionsInput(["", ""]);
        setNewPostImages([]);
        setCrosspostSource(null);
        setIsCreatePostOpen(false);
        await refreshData();
        openPostThread(data.postId);
      } else {
        setPostFormError(data.error || "Failed to publish post.");
      }
    } finally {
      setPublishing(false);
    }
  };

  const handleCreateBoard = async (e: React.FormEvent) => {
    e.preventDefault();
    setBoardFormError("");
    if (!requireAuth()) return;
    const res = await fetch("/api/boards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug: newBoardSlug, description: newBoardDesc }),
    });
    const data = await safeJson(res);
    if (!res.ok) {
      setBoardFormError(data.error || "Failed to create board.");
      return;
    }
    await refreshData();
    setActiveBoard(data.board.slug);
    setNewPostBoard(data.board.slug);
    setNewBoardSlug("");
    setNewBoardDesc("");
    setIsCreateBoardOpen(false);
  };

  const navigateToPostPage = useCallback(
    (post: { id: string; board: string; title: string }, e?: React.MouseEvent) => {
      if (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
      }
      if (typeof window !== "undefined") {
        sessionStorage.setItem("dailybanter_feed_scroll", String(window.scrollY));
      }
      router.push(getPostPath({ id: post.id, boardSlug: post.board, title: post.title }));
    },
    [router]
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = sessionStorage.getItem("dailybanter_feed_scroll");
    if (saved) {
      const y = Number(saved);
      if (!Number.isNaN(y) && y > 0) {
        requestAnimationFrame(() => window.scrollTo(0, y));
      }
      sessionStorage.removeItem("dailybanter_feed_scroll");
    }
  }, []);
  const handleSharePost = (postId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const shareUrl = `${window.location.origin}/?post=${encodeURIComponent(postId)}`;
    navigator.clipboard?.writeText(shareUrl);
    setCopiedId(postId);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const toggleMuteTag = (tag: string) => {
    setMutedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const recentPosts = useMemo(() => {
    return recentPostIds
      .map((id) => posts.find((p) => p.id === id))
      .filter((p): p is Post => Boolean(p))
      .slice(0, 5);
  }, [recentPostIds, posts]);

  const visiblePosts = useMemo(() => {
    const sorted = posts
      .filter((post) => {
        if (feedMode === "spam") {
          if (!post.isSpam) return false;
        } else {
          if (post.isSpam) return false;
        }
        if (feedMode === "saved" && !post.isSaved) return false;
        if (feedMode === "following" && !followingList.includes(post.author)) return false;
        if (activeBoard !== "all" && post.board !== activeBoard) return false;
        if (activeCategory !== "all" && inferCategoryTag({ tags: post.tags, boardSlug: post.board, title: post.title, body: post.body }) !== activeCategory) return false;
        if (post.tags.some((t) => mutedTags.includes(t))) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchTitle = post.title.toLowerCase().includes(q);
          const matchBody = post.body.toLowerCase().includes(q);
          const matchAuthor = post.author.toLowerCase().includes(q);
          const matchFlair = (post.flair || "").toLowerCase().includes(q);
          if (!matchTitle && !matchBody && !matchAuthor && !matchFlair) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "new") return b.createdAt - a.createdAt;
        if (sortBy === "top") return b.upvotes - b.downvotes - (a.upvotes - a.downvotes);
        if (sortBy === "controversial")
          return (
            calculateControversialScore(b.upvotes, b.downvotes) -
            calculateControversialScore(a.upvotes, a.downvotes)
          );
        return calculateHotScore(b) - calculateHotScore(a);
      });

    if (sortBy === "hot" && activeBoard === "all" && sorted.length > 2) {
      const remaining = [...sorted];
      const diversified: Post[] = [];
      while (remaining.length > 0) {
        const prev1 = diversified[diversified.length - 1]?.board;
        const prev2 = diversified[diversified.length - 2]?.board;
        const streakBoard = prev1 && prev1 === prev2 ? prev1 : null;
        const pickIdx = streakBoard
          ? remaining.findIndex((p) => p.board !== streakBoard)
          : 0;
        const chosenIdx = pickIdx >= 0 ? pickIdx : 0;
        diversified.push(remaining.splice(chosenIdx, 1)[0]);
      }
      return diversified;
    }

    return sorted;
  }, [posts, feedMode, followingList, activeBoard, activeCategory, mutedTags, searchQuery, sortBy]);

  const selectedPost = useMemo(() => {
    const found = posts.find((p) => p.id === selectedPostId) || null;
    if (!found) return null;
    return {
      ...found,
      comments: sortCommentTree(found.comments, commentSortBy),
    };
  }, [posts, selectedPostId, commentSortBy]);

  const currentBoardInfo = boards.find((b) => b.slug === activeBoard);

  return (
    <div className="min-h-screen bg-[#000000] text-[#F2F5F7]">
      {/* Reddit-style top bar */}
      <header className="sticky top-0 z-30 bg-[#000000]/95 backdrop-blur border-b border-[#1C2024]">
        <div className="max-w-[1480px] mx-auto px-4 h-14 flex items-center justify-between gap-4">
          <button
            onClick={() => {
              setActiveBoard("all");
              setFeedMode("default");
              setSortBy("hot");
              setSelectedPostId(null);
                setActiveProfile(null);
                setActiveProfile(null);
            }}
            className="flex items-center gap-2 text-left shrink-0"
          >
            <div className="w-8 h-8 rounded-full bg-[#40B9F5] flex items-center justify-center font-black text-[#000000] text-base">
              D
            </div>
            <span className="font-extrabold tracking-tight text-xl text-white">
              dailybanter
            </span>
          </button>

          <div className="flex-1 max-w-xl relative">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search DailyBanter"
              className="w-full bg-[#181C1F] border border-transparent focus:border-[#40B9F5]/60 rounded-full pl-10 pr-4 py-1.5 text-sm text-neutral-100 placeholder-neutral-400 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {user ? (
              <>
                <button
                  onClick={() => setIsInboxOpen(true)}
                  className="relative p-2 rounded-full bg-[#181C1F] hover:bg-[#22272B] text-neutral-200 hover:text-white"
                  title="Notifications Inbox"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#40B9F5] text-black text-[10px] font-bold flex items-center justify-center">
                      {unreadCount}
                    </span>
                  )}
                </button>
                <div className="relative">
  <button
    type="button"
    onClick={() => setIsAccountMenuOpen((prev) => !prev)}
    title="Account menu"
    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#14181B] border border-[#2A3036] hover:border-[#40B9F5] text-xs font-semibold text-white"
  >
    <span>u/{user.username}</span>
    <ChevronDown className={`w-3.5 h-3.5 text-neutral-400 transition-transform ${isAccountMenuOpen ? "rotate-180" : ""}`} />
  </button>
  {isAccountMenuOpen && (
    <>
      <div
        className="fixed inset-0 z-30"
        onClick={() => setIsAccountMenuOpen(false)}
      />
      <div className="absolute right-0 mt-1.5 w-44 rounded-xl border border-[#2A3036] bg-[#0E1113] shadow-2xl py-1 z-40 text-xs">
        <button
          type="button"
          onClick={() => {
            setIsAccountMenuOpen(false);
            openUserProfile(user.username);
          }}
          className="w-full text-left px-3.5 py-2 text-neutral-200 hover:bg-[#14181B] hover:text-white"
        >
          Profile
        </button>
        <button
          type="button"
          onClick={() => {
            setIsAccountMenuOpen(false);
            setSettingsStatus("");
            setSettingsFlairInput(activeProfile?.flair || "");
            setIsSettingsOpen(true);
          }}
          className="w-full text-left px-3.5 py-2 text-neutral-200 hover:bg-[#14181B] hover:text-white"
        >
          Settings
        </button>
        <div className="my-1 border-t border-[#1E2328]" />
        <button
          type="button"
          onClick={async () => {
            setIsAccountMenuOpen(false);
            await handleLogout();
          }}
          className="w-full text-left px-3.5 py-2 text-red-400 hover:bg-red-500/10"
        >
          Log out
        </button>
      </div>
    </>
  )}
</div>
              </>
            ) : (
              <button
                onClick={() => {
                  setAuthMode("login");
                  setAuthError("");
                  setIsAuthOpen(true);
                }}
                className="bg-[#181C1F] hover:bg-[#22272B] text-neutral-100 font-semibold text-xs px-3.5 py-2 rounded-full flex items-center gap-1.5"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Log In</span>
              </button>
            )}

            <button
              onClick={() => {
                if (!requireAuth()) return;
                setPostFormError("");
                setCrosspostSource(null);
                setPollOptionsInput(["", ""]);
                setNewPostImages([]);
                if (activeBoard !== "all") setNewPostBoard(activeBoard);
                setIsCreatePostOpen(true);
              }}
              className="bg-[#181C1F] hover:bg-[#22272B] text-neutral-100 font-semibold text-xs sm:text-sm px-3.5 py-1.5 rounded-full flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-4 h-4 text-[#40B9F5]" />
              <span>Create</span>
            </button>
          </div>
        </div>
      </header>

      {bannerError && (
        <div className="max-w-[1480px] mx-auto px-4 pt-3">
          <div className="bg-red-500/15 border border-red-500/40 text-red-300 rounded-xl px-4 py-2 text-xs flex items-center justify-between">
            <span>{bannerError}</span>
            <button onClick={() => setBannerError("")} className="text-red-300 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Three-column Reddit-style shell */}
      <div className="max-w-[1480px] mx-auto px-3 sm:px-4 py-3 grid grid-cols-1 lg:grid-cols-[224px_minmax(0,1fr)_312px] gap-6">
        {/* Left Navigation Rail */}
        <aside className=" lg:sticky lg:top-16 lg:self-start space-y-4">
          <nav className="space-y-0.5">
            <button
              onClick={() => {
                setActiveBoard("all");
                setFeedMode("default");
                setSortBy("hot");
                setSelectedPostId(null);
                setActiveProfile(null);
                setActiveProfile(null);
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                activeBoard === "all" && feedMode === "default" && sortBy === "hot"
                  ? "bg-[#181C1F] text-white font-semibold"
                  : "text-neutral-300 hover:bg-[#0E1113]"
              }`}
            >
              <Home className="w-4 h-4 text-neutral-300" />
              <span>Home</span>
            </button>

            <button
              onClick={() => {
                setActiveBoard("all");
                setFeedMode("default");
                setSortBy("top");
                setSelectedPostId(null);
                setActiveProfile(null);
                setActiveProfile(null);
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                activeBoard === "all" && feedMode === "default" && sortBy === "top"
                  ? "bg-[#181C1F] text-white font-semibold"
                  : "text-neutral-300 hover:bg-[#0E1113]"
              }`}
            >
              <TrendingUp className="w-4 h-4 text-neutral-300" />
              <span>Popular</span>
            </button>

            <button
              onClick={() => {
                if (!requireAuth()) return;
                setFeedMode(feedMode === "following" ? "default" : "following");
                setSelectedPostId(null);
                setActiveProfile(null);
                setActiveProfile(null);
              }}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                feedMode === "following"
                  ? "bg-[#181C1F] text-white font-semibold"
                  : "text-neutral-300 hover:bg-[#0E1113]"
              }`}
            >
              <span className="flex items-center gap-3">
                <UserPlus className="w-4 h-4 text-neutral-300" />
                <span>Following</span>
              </span>
              {followingList.length > 0 && (
                <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-[#181C1F] text-[#63C6F7]">
                  {followingList.length}
                </span>
              )}
            </button>

            <button
              onClick={() => {
                if (!requireAuth()) return;
                setFeedMode(feedMode === "saved" ? "default" : "saved");
                setSelectedPostId(null);
                setActiveProfile(null);
                setActiveProfile(null);
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                feedMode === "saved"
                  ? "bg-[#181C1F] text-white font-semibold"
                  : "text-neutral-300 hover:bg-[#0E1113]"
              }`}
            >
              <Bookmark className="w-4 h-4 text-neutral-300" />
              <span>Saved</span>
            </button>

            <button
              onClick={() => {
                setFeedMode(feedMode === "spam" ? "default" : "spam");
                setSelectedPostId(null);
                setActiveProfile(null);
                setActiveProfile(null);
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                feedMode === "spam"
                  ? "bg-[#181C1F] text-red-300 font-semibold"
                  : "text-neutral-300 hover:bg-[#0E1113]"
              }`}
            >
              <AlertTriangle className="w-4 h-4 text-neutral-400" />
              <span>Spam Archive</span>
            </button>

            <button
              onClick={() => {
                if (!requireAuth()) return;
                setBoardFormError("");
                setIsCreateBoardOpen(true);
              }}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-neutral-300 hover:bg-[#0E1113] transition-colors"
            >
              <Plus className="w-4 h-4 text-neutral-300" />
              <span>Start a board</span>
            </button>
          </nav>

          <div className="border-t border-[#1C2024] pt-3">
            <div className="px-3.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
              Boards
            </div>
            <div className="space-y-0.5">
              {boards.map((board) => (
                <button
                  key={board.slug}
                  onClick={() => {
                    setActiveBoard(board.slug);
                    setFeedMode("default");
                    setSelectedPostId(null);
                setActiveProfile(null);
                setActiveProfile(null);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-sm transition-colors ${
                    activeBoard === board.slug && feedMode === "default"
                      ? "bg-[#181C1F] text-white font-semibold"
                      : "text-neutral-300 hover:bg-[#0E1113]"
                  }`}
                >
                  <Hash className="w-3.5 h-3.5 text-[#40B9F5]" />
                  <span className="truncate">{board.slug}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-[#1C2024] pt-3 px-2">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-400 mb-2">
              <EyeOff className="w-3.5 h-3.5" />
              <span>Muted Tags</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {["politics", "nsfw", "ragebait", "satire", "tech", "unpopular"].map((tag) => {
                const isMuted = mutedTags.includes(tag);
                return (
                  <button
                    key={tag}
                    onClick={() => toggleMuteTag(tag)}
                    className={`text-[11px] px-2.5 py-1 rounded-full transition-colors ${
                      isMuted
                        ? "bg-red-500/15 text-red-400 line-through"
                        : "bg-[#14181B] text-neutral-400 hover:text-neutral-200"
                    }`}
                  >
                    #{tag}
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Center Feed Column */}
        <main className="max-w-[780px] mx-auto w-full space-y-2.5">
      {activeProfile ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#1C2024]">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-[#40B9F5] text-black font-black text-xl flex items-center justify-center shrink-0">
                {activeProfile.username.charAt(0).toUpperCase()}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-extrabold text-white">{activeProfile.username}</h1>
                  {activeProfile.flair && (
                    <span className="px-2 py-0.5 rounded-full bg-[#181C1F] text-[#63C6F7] text-xs font-medium">
                      {activeProfile.flair}
                    </span>
                  )}
                </div>
                <div className="text-xs text-neutral-400">u/{activeProfile.username}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveProfile(null)}
              className="px-3 py-1.5 rounded-full bg-[#14181B] hover:bg-[#181C1F] text-xs font-semibold text-neutral-300 flex items-center gap-1.5"
            >
              <X className="w-3.5 h-3.5" />
              <span>Back to Feed</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 border-b border-[#1C2024] pb-2">
            {(["overview", "posts", "comments", "saved"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setProfileTab(tab)}
                className={`px-4 py-2 rounded-full text-xs font-bold capitalize transition-colors ${
                  profileTab === tab
                    ? "bg-[#181C1F] text-white"
                    : "text-neutral-400 hover:bg-[#0E1113] hover:text-neutral-200"
                }`}
              >
                {tab === "posts"
                  ? `Posts (${activeProfile.posts.length})`
                  : tab === "comments"
                  ? `Comments (${activeProfile.comments.length})`
                  : tab === "saved"
                  ? `Saved (${posts.filter((p) => p.isSaved).length})`
                  : "Overview"}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 bg-[#0E1113] border border-[#1C2024] rounded-xl px-3.5 py-2">
            <button
              type="button"
              onClick={() => {
                if (!requireAuth()) return;
                setIsCreatePostOpen(true);
              }}
              className="px-3.5 py-1.5 rounded-full bg-[#14181B] hover:bg-[#181C1F] text-xs font-bold text-white border border-[#2A3036]"
            >
              + Create Post
            </button>
            <span className="text-[11px] text-neutral-500">
              {activeProfile.posts.length + activeProfile.comments.length} contributions
            </span>
          </div>

          {(profileTab === "overview" || profileTab === "posts") && (
            <div className="space-y-2">
              {profileTab === "posts" && activeProfile.posts.length === 0 ? (
                <div className="bg-[#0E1113] rounded-2xl p-8 text-center text-xs text-neutral-500">
                  No posts yet.
                </div>
              ) : (
                activeProfile.posts.map((p) => (
                  <div
                    key={p.id}
                    onClick={() => openPostThread(p.id)}
                    className="p-3.5 rounded-xl bg-[#0E1113] hover:bg-[#14181B] border border-[#1C2024] cursor-pointer transition-colors"
                  >
                    <div className="text-[11px] text-neutral-400 mb-1">
                      b/{p.board} ? u/{activeProfile.username} ? {timeAgo(p.createdAt)} ? {p.rep} Rep ? {p.commentCount} comments
                    </div>
                    <div className="text-sm font-bold text-neutral-100">{p.title}</div>
                  </div>
                ))
              )}
            </div>
          )}

          {(profileTab === "overview" || profileTab === "comments") && (
            <div className="space-y-2">
              {profileTab === "comments" && activeProfile.comments.length === 0 ? (
                <div className="bg-[#0E1113] rounded-2xl p-8 text-center text-xs text-neutral-500">
                  No comments yet.
                </div>
              ) : (
                activeProfile.comments.map((c) => (
                  <div
                    key={c.id}
                    onClick={() => openPostThread(c.postId)}
                    className="p-3.5 rounded-xl bg-[#0E1113] hover:bg-[#14181B] border border-[#1C2024] cursor-pointer transition-colors"
                  >
                    <div className="text-[11px] text-neutral-400 mb-1">
                      b/{c.board} ? {c.postTitle} ? u/{activeProfile.username} commented {timeAgo(c.createdAt)}
                    </div>
                    <p className="text-xs text-neutral-200 line-clamp-3">{c.body}</p>
                    <div className="text-[11px] text-neutral-500 mt-1.5">{c.rep} Rep</div>
                  </div>
                ))
              )}
            </div>
          )}

          {profileTab === "saved" && (
            <div className="space-y-2">
              {posts.filter((p) => p.isSaved).length === 0 ? (
                <div className="bg-[#0E1113] rounded-2xl p-8 text-center text-xs text-neutral-500">
                  No saved posts yet.
                </div>
              ) : (
                posts
                  .filter((p) => p.isSaved)
                  .map((p) => (
                    <div
                      key={p.id}
                      onClick={() => openPostThread(p.id)}
                      className="p-3.5 rounded-xl bg-[#0E1113] hover:bg-[#14181B] border border-[#1C2024] cursor-pointer transition-colors"
                    >
                      <div className="text-[11px] text-neutral-400 mb-1">
                        b/{p.board} ? u/{p.author} ? {timeAgo(p.createdAt)}
                      </div>
                      <div className="text-sm font-bold text-neutral-100">{p.title}</div>
                    </div>
                  ))
              )}
            </div>
          )}
        </div>
      ) : (
        <>

          {/* Top Reddit-style feed tabs & sort bar */}
          <div className="flex items-center justify-between gap-2 pb-1 border-b border-[#1C2024]">
            <div className="flex items-center gap-1">
              <button
                onClick={() => {
                  setFeedMode("default");
                  setActiveBoard("all");
                }}
                className={`px-3 py-2 text-sm font-semibold border-b-2 transition-colors ${
                  feedMode === "default" && activeBoard === "all"
                    ? "border-white text-white"
                    : "border-transparent text-neutral-400 hover:text-neutral-200"
                }`}
              >
                For You
              </button>
              <button
                onClick={() => {
                  if (!requireAuth()) return;
                  setFeedMode("following");
                }}
                className={`px-3 py-2 text-sm font-semibold border-b-2 transition-colors ${
                  feedMode === "following"
                    ? "border-white text-white"
                    : "border-transparent text-neutral-400 hover:text-neutral-200"
                }`}
              >
                Following
              </button>
              {activeBoard !== "all" && feedMode === "default" && (
                <span className="ml-2 px-2.5 py-1 rounded-full bg-[#181C1F] text-xs font-semibold text-[#63C6F7] flex items-center gap-1.5">
                  b/{activeBoard}
                  <button
                    onClick={() => setActiveBoard("all")}
                    className="hover:text-white"
                    title="Clear board filter"
                  >
                    Ã—
                  </button>
                </span>
              )}
            </div>

            <div className="flex items-center gap-1 text-xs">
              {(
                [
                  { id: "hot", label: "Hot", icon: Flame },
                  { id: "new", label: "New", icon: Clock },
                  { id: "top", label: "Top", icon: TrendingUp },
                  { id: "controversial", label: "Controversial", icon: Zap },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setSortBy(tab.id)}
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-full font-medium transition-colors ${
                      sortBy === tab.id
                        ? "bg-[#181C1F] text-white"
                        : "text-neutral-400 hover:text-neutral-200 hover:bg-[#0E1113]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 text-[#40B9F5]" />
                    <span className="hidden sm:inline">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {currentBoardInfo && feedMode === "default" && activeBoard !== "all" && (
            <div className="bg-[#0E1113] rounded-xl px-4 py-3">
              <div className="text-sm font-bold text-white">{currentBoardInfo.name}</div>
              <div className="text-xs text-neutral-400 mt-0.5">{currentBoardInfo.description}</div>
            </div>
          )}

          {loading ? (
            <div className="bg-[#0E1113] rounded-2xl p-10 text-center text-sm text-neutral-400">
              Loading threads...
            </div>
          ) : visiblePosts.length === 0 ? (
            <div className="bg-[#0E1113] rounded-2xl p-12 text-center space-y-2.5">
              <Compass className="w-8 h-8 text-[#40B9F5] mx-auto" />
              <p className="text-neutral-300 text-sm font-medium">
                {feedMode === "saved"
                  ? "No saved posts yet."
                  : feedMode === "following"
                  ? "No posts from users you follow yet."
                  : feedMode === "spam"
                  ? "No posts in the spam archive."
                  : "No posts yet for this board or filter."}
              </p>
              {feedMode === "default" && (
                <button
                  onClick={() => {
                    if (!requireAuth()) return;
                    setPostFormError("");
                    setCrosspostSource(null);
                    setPollOptionsInput(["", ""]);
                    setNewPostImages([]);
                    setIsCreatePostOpen(true);
                  }}
                  className="px-4 py-2 bg-[#40B9F5] hover:bg-[#27A6E6] text-black text-xs font-bold rounded-full"
                >
                  Create a post
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-[#181C1F]">
              {visiblePosts.map((post) => {
                const netScore = post.upvotes - post.downvotes;
                const commentCount = countAllComments(post.comments);
                const isOwner = Boolean(user && user.username === post.author);

                return (
                  <article
                    key={post.id}
                    onClick={(e) => openPostThread(post.id, e)}
                    className="py-3 px-2.5 rounded-xl hover:bg-[#0E1113] cursor-pointer transition-colors"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-400 mb-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveBoard(post.board);
                            setFeedMode("default");
                          }}
                          className="font-bold text-neutral-200 hover:text-[#40B9F5]"
                        >
                          b/{post.board}
                        </button>
                        <span>•</span>
                        <span>{timeAgo(post.createdAt)}</span>
                        <span>•</span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            openUserProfile(post.author);
                          }}
                          className="hover:text-[#40B9F5] hover:underline text-neutral-400"
                        >
                          u/{post.author}
                        </button>
                        {post.authorFlair && (
                          <span className="px-1.5 py-0.5 rounded-full bg-[#181C1F] text-[#63C6F7] text-[10px]">
                            {post.authorFlair}
                          </span>
                        )}
                        {post.editedAt && <span className="text-neutral-500 italic">(edited)</span>}
                        {post.locked && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 text-[10px] font-semibold">
                            <Lock className="w-2.5 h-2.5" /> Locked
                          </span>
                        )}
                        {post.isSpam && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-500/15 text-red-300 text-[10px] font-semibold">
                            <AlertTriangle className="w-2.5 h-2.5" /> Spam
                          </span>
                        )}
                      </div>

                      {user && user.username !== post.author && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleFollow(post.author);
                          }}
                          className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                            followingList.includes(post.author)
                              ? "bg-[#181C1F] text-[#63C6F7]"
                              : "bg-[#40B9F5] hover:bg-[#27A6E6] text-black"
                          }`}
                        >
                          {followingList.includes(post.author) ? "Following" : "Follow"}
                        </button>
                      )}
                    </div>

                    {post.crosspostSource && (
                      <div className="mb-1.5 inline-flex items-center gap-1.5 text-[11px] px-2.5 py-0.5 rounded-full bg-[#14181B] text-neutral-400">
                        <Repeat2 className="w-3 h-3 text-[#40B9F5]" />
                        <span>
                          Crossposted from{" "}
                          <strong className="text-neutral-200">b/{post.crosspostSource.board}</strong>{" "}
                          by u/{post.crosspostSource.author}
                        </span>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <Link href={getPostPath({ id: post.id, boardSlug: post.board, title: post.title })} onClick={(e) => navigateToPostPage(post, e)} className="hover:text-[#63C6F7] transition-colors"><h2 className="text-lg font-bold text-white leading-snug">{post.title}</h2></Link>
                      {post.flair && (
                        <span className="inline-flex items-center gap-1 text-[11px] px-2.5 py-0.5 rounded-full bg-[#40B9F5]/15 text-[#63C6F7] font-semibold">
                          <Tag className="w-2.5 h-2.5" />
                          {post.flair}
                        </span>
                      )}
                    </div>

                    {(() => {
                      const rawTagStr = Array.isArray(post.tags) ? post.tags.join(",") : String(post.tags || "");
                      const cardTags = parsePostTags(rawTagStr).slice(0, 4);
                      if (cardTags.length === 0) return null;
                      return (
                        <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                          {cardTags.map((tag) => (
                            <Link
                              key={tag}
                              href={`/t/${encodeURIComponent(tag)}`}
                              onClick={(e) => e.stopPropagation()}
                              className="text-[11px] px-2 py-0.5 rounded-full bg-[#14181B] border border-[#242A30] text-neutral-400 hover:border-[#40B9F5]/60 hover:text-[#63C6F7] transition-colors"
                            >
                              #{tag}
                            </Link>
                          ))}
                        </div>
                      );
                    })()}

                    <GalleryBox images={post.images} title={post.title} maxHeightClass={post.url ? "max-h-[220px]" : "max-h-[320px]"} />

                    {post.poll && (
                      <PollBox
                        postId={post.id}
                        poll={post.poll}
                        onVoteOption={handlePollVote}
                      />
                    )}

                    {post.url && (() => {
                      let urlLabel = post.url;
                      try {
                        const parsed = new URL(post.url);
                        const compact = `${parsed.hostname}${parsed.pathname && parsed.pathname !== "/" ? "/..." : ""}`;
                        if (post.url.length > 45) {
                          urlLabel = compact;
                        }
                      } catch {
                        if (post.url.length > 45) {
                          urlLabel = `${post.url.slice(0, 42)}...`;
                        }
                      }
                      return (
                        <a
                          href={post.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={post.url}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 max-w-full min-w-0 text-xs text-[#40B9F5] hover:underline mb-2"
                        >
                          <ExternalLink className="w-3 h-3 shrink-0" />
                          <span className="truncate">{urlLabel}</span>
                        </a>
                      );
                    })()}

                    {post.body && (
                      <div className="text-sm text-neutral-300 line-clamp-4 mb-2.5">
                        <MarkdownText content={post.body} />
                      </div>
                    )}

                    {/* Reddit-style horizontal action pills */}
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="flex flex-wrap items-center gap-2 pt-1 text-xs text-neutral-300"
                    >
                      <div className="inline-flex items-center gap-1 bg-[#181C1F] rounded-full px-2 py-1">
                        <button
                          onClick={(e) => handleVote("post", post.id, 1, e)}
                          className={`p-0.5 rounded-full hover:bg-[#24292E] ${
                            post.userVote === 1 ? "text-[#40B9F5]" : "text-neutral-300"
                          }`}
                        >
                          <ArrowBigUp className="w-4 h-4 fill-current" />
                        </button>
                        <span
                          className={`font-bold px-0.5 ${
                            post.userVote === 1
                              ? "text-[#40B9F5]"
                              : post.userVote === -1
                              ? "text-indigo-400"
                              : "text-neutral-200"
                          }`}
                        >
                          {netScore}
                        </span>
                        <button
                          onClick={(e) => handleVote("post", post.id, -1, e)}
                          className={`p-0.5 rounded-full hover:bg-[#24292E] ${
                            post.userVote === -1 ? "text-indigo-400" : "text-neutral-300"
                          }`}
                        >
                          <ArrowBigDown className="w-4 h-4 fill-current" />
                        </button>
                      </div>

                      <button
                        onClick={(e) => openPostThread(post.id, e)}
                        className="inline-flex items-center gap-1.5 bg-[#181C1F] hover:bg-[#22272B] rounded-full px-3 py-1.5 font-medium"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>{commentCount}</span>
                      </button>

                      <button
                        onClick={(e) => handleToggleSavePost(post.id, e)}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-medium ${
                          post.isSaved
                            ? "bg-[#40B9F5]/15 text-[#63C6F7]"
                            : "bg-[#181C1F] hover:bg-[#22272B]"
                        }`}
                      >
                        <Bookmark
                          className={`w-3.5 h-3.5 ${post.isSaved ? "fill-current" : ""}`}
                        />
                        <span>{post.isSaved ? "Saved" : "Save"}</span>
                      </button>

                      <button
                        onClick={(e) => openCrosspostModal(post, e)}
                        className="inline-flex items-center gap-1.5 bg-[#181C1F] hover:bg-[#22272B] rounded-full px-3 py-1.5 font-medium"
                      >
                        <Repeat2 className="w-3.5 h-3.5" />
                        <span>Crosspost</span>
                      </button>

                      <button
                        onClick={(e) => handleSharePost(post.id, e)}
                        className="inline-flex items-center gap-1.5 bg-[#181C1F] hover:bg-[#22272B] rounded-full px-3 py-1.5 font-medium"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>{copiedId === post.id ? "Copied" : "Share"}</span>
                      </button>

                      {isOwner && (
                        <>
                          <button
                            onClick={(e) =>
                              handleModeratePost(post.id, { locked: !post.locked }, e)
                            }
                            className="inline-flex items-center gap-1 bg-[#181C1F] hover:bg-[#22272B] rounded-full px-2.5 py-1.5 text-neutral-300 hover:text-amber-300"
                          >
                            {post.locked ? (
                              <>
                                <Unlock className="w-3.5 h-3.5" />
                                <span>Unlock</span>
                              </>
                            ) : (
                              <>
                                <Lock className="w-3.5 h-3.5" />
                                <span>Lock</span>
                              </>
                            )}
                          </button>

                          <button
                            onClick={(e) =>
                              handleModeratePost(post.id, { isSpam: !post.isSpam }, e)
                            }
                            className="inline-flex items-center gap-1 bg-[#181C1F] hover:bg-[#22272B] rounded-full px-2.5 py-1.5 text-neutral-300 hover:text-red-400"
                          >
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>{post.isSpam ? "Unspam" : "Spam"}</span>
                          </button>

                          <button
                            onClick={(e) => startEditingPost(post, e)}
                            className="inline-flex items-center gap-1 bg-[#181C1F] hover:bg-[#22272B] rounded-full px-2.5 py-1.5 text-neutral-300 hover:text-[#63C6F7]"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>

                          {confirmDeletePostId !== post.id ? (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setConfirmDeletePostId(post.id);
                              }}
                              className="inline-flex items-center gap-1 bg-[#181C1F] hover:bg-[#22272B] rounded-full px-2.5 py-1.5 text-neutral-300 hover:text-red-400"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete</span>
                            </button>
                          ) : (
                            <div className="inline-flex items-center gap-2 bg-red-500/15 text-red-300 rounded-full px-3 py-1">
                              <span>Delete?</span>
                              <button
                                onClick={(e) => handleDeletePost(post.id, e)}
                                className="text-red-400 font-bold"
                              >
                                Yes
                              </button>
                              <button
                                onClick={() => setConfirmDeletePostId(null)}
                                className="text-neutral-300"
                              >
                                No
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        
        </>
      )}</main>

        {/* Right Sidebar: Recent Posts & Charter */}
        <aside className=" lg:sticky lg:top-16 lg:self-start space-y-4">
{activeProfile ? (

          <div className="bg-[#0E1113] border border-[#1C2024] rounded-2xl overflow-hidden">
            <div className="h-20 bg-gradient-to-r from-[#1D4ED8] via-[#40B9F5] to-[#0E7490]" />
            <div className="p-4 space-y-4">
              <div>
                <h2 className="text-base font-extrabold text-white">{activeProfile.username}</h2>
                <div className="flex flex-wrap items-center gap-2 mt-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (typeof navigator !== "undefined" && navigator.clipboard) {
                        navigator.clipboard.writeText(window.location.href).catch(() => {});
                      }
                    }}
                    className="px-3.5 py-1.5 rounded-full bg-[#181C1F] hover:bg-[#22272B] text-xs font-bold text-white"
                  >
                    Share
                  </button>
                  {user && user.username !== activeProfile.username && (
                    <button
                      type="button"
                      onClick={() => handleToggleFollow(activeProfile.username)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold ${
                        activeProfile.isFollowing
                          ? "bg-[#181C1F] text-[#63C6F7]"
                          : "bg-[#40B9F5] hover:bg-[#27A6E6] text-black"
                      }`}
                    >
                      {activeProfile.isFollowing ? "Following" : "Follow"}
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#1C2024]">
                <div>
                  <div className="text-sm font-extrabold text-white">{activeProfile.totalRep}</div>
                  <div className="text-[11px] text-neutral-400">Total Rep</div>
                </div>
                <div>
                  <div className="text-sm font-extrabold text-white">
                    {activeProfile.posts.length + activeProfile.comments.length}
                  </div>
                  <div className="text-[11px] text-neutral-400">Contributions</div>
                </div>
                <div>
                  <div className="text-sm font-extrabold text-white">{activeProfile.followersCount}</div>
                  <div className="text-[11px] text-neutral-400">Followers</div>
                </div>
                <div>
                  <div className="text-sm font-extrabold text-white">{timeAgo(activeProfile.createdAt)}</div>
                  <div className="text-[11px] text-neutral-400">Account Age</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#1C2024] text-xs">
                <div className="bg-[#14181B] rounded-xl p-2.5">
                  <div className="font-bold text-[#63C6F7]">{activeProfile.postRep}</div>
                  <div className="text-[10px] uppercase text-neutral-500">Post Rep</div>
                </div>
                <div className="bg-[#14181B] rounded-xl p-2.5">
                  <div className="font-bold text-neutral-200">{activeProfile.commentRep}</div>
                  <div className="text-[10px] uppercase text-neutral-500">Comment Rep</div>
                </div>
              </div>

              {user && user.username === activeProfile.username && (
                <form onSubmit={handleSaveUserFlair} className="pt-2 border-t border-[#1C2024] space-y-2">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                    User Flair
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={32}
                      value={profileFlairInput}
                      onChange={(e) => setProfileFlairInput(e.target.value)}
                      placeholder="Set your user flair..."
                      className="flex-1 bg-[#14181B] border border-[#2A3036] rounded-full px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#40B9F5]"
                    />
                    <button
                      type="submit"
                      disabled={savingFlair}
                      className="px-3 py-1.5 rounded-full bg-[#181C1F] hover:bg-[#22272B] text-[#63C6F7] text-xs font-bold"
                    >
                      {savingFlair ? "..." : "Save"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>

) : (
<>
          <div className="bg-[#0E1113] rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                Recent Posts
              </span>
              {recentPosts.length > 0 && (
                <button
                  onClick={() => setRecentPostIds([])}
                  className="text-xs font-semibold text-[#40B9F5] hover:underline"
                >
                  Clear
                </button>
              )}
            </div>

            {recentPosts.length === 0 ? (
              <p className="text-xs text-neutral-500">
                Threads you open will appear here for quick return.
              </p>
            ) : (
              <div className="space-y-2.5">
                {recentPosts.map((rp) => {
                  const rep = rp.upvotes - rp.downvotes;
                  const cCount = countAllComments(rp.comments);
                  return (
                    <div
                      key={rp.id}
                      onClick={() => openPostThread(rp.id)}
                      className="flex items-start justify-between gap-2.5 cursor-pointer group"
                    >
                      <div className="min-w-0">
                        <div className="text-[11px] text-neutral-400 flex items-center gap-1">
                          <span className="font-semibold text-neutral-300">b/{rp.board}</span>
                          <span>•</span>
                          <span>{timeAgo(rp.createdAt)}</span>
                        </div>
                        <div className="text-xs font-semibold text-neutral-200 group-hover:text-[#63C6F7] line-clamp-2 mt-0.5">
                          {rp.title}
                        </div>
                        <div className="text-[11px] text-neutral-500 mt-0.5">
                          {rep} upvotes • {cCount} comments
                        </div>
                      </div>
                      {rp.images[0] && (
                        <img
                          src={rp.images[0]}
                          alt={rp.title}
                          className="w-14 h-12 rounded-md object-cover shrink-0 bg-[#181C1F]"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-[#0E1113] rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-neutral-300">
              <ShieldOff className="w-4 h-4 text-[#40B9F5]" />
              <span>DailyBanter</span>
            </div>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Pseudonymous accounts, transparent Rep, zero speech policing. Authors can lock threads or archive spam without banning users.
            </p>
          </div>
        </>
)}</aside>
      </div>

      {/* Modals */}
      {isInboxOpen && (
        <div
          onClick={() => setIsInboxOpen(false)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#0E1113] border border-[#22272B] rounded-2xl w-full max-w-lg p-6 space-y-4 max-h-[85vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-[#22272B] pb-3">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#40B9F5]" />
                <h3 className="text-lg font-bold text-white">Notifications Inbox</h3>
              </div>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    onClick={handleMarkAllRead}
                    className="text-xs text-[#40B9F5] hover:underline font-semibold flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" /> Mark all read
                  </button>
                )}
                <button
                  onClick={() => setIsInboxOpen(false)}
                  className="p-1 rounded-full hover:bg-[#181C1F] text-neutral-400 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {notifications.length === 0 ? (
              <p className="text-xs text-neutral-500 py-6 text-center">No notifications yet.</p>
            ) : (
              <div className="space-y-2">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    onClick={() => {
                      if (n.postId) {
                        setIsInboxOpen(false);
                        openPostThread(n.postId);
                      }
                    }}
                    className={`p-3 rounded-xl text-xs transition-colors ${
                      n.postId ? "cursor-pointer" : ""
                    } ${
                      n.read
                        ? "bg-[#14181B] text-neutral-400"
                        : "bg-[#40B9F5]/15 text-neutral-100"
                    }`}
                  >
                    <div className="font-medium">{n.message}</div>
                    <div className="text-[11px] text-neutral-500 mt-1">{timeAgo(n.createdAt)}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {editingPostId && (
        <div
          onClick={() => setEditingPostId(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => handleSavePostEdit(e, editingPostId)}
            className="bg-[#0E1113] border border-[#22272B] rounded-2xl w-full max-w-lg p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Edit Post</h3>
              <button
                type="button"
                onClick={() => setEditingPostId(null)}
                className="text-neutral-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {editPostError && (
              <div className="p-2.5 rounded-lg bg-red-500/15 border border-red-500/40 text-xs text-red-400">
                {editPostError}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-neutral-400 mb-1">Title *</label>
              <input
                type="text"
                required
                value={editPostTitle}
                onChange={(e) => setEditPostTitle(e.target.value)}
                className="w-full bg-[#14181B] border border-[#2A3036] rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[#40B9F5]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-400 mb-1">
                Post Flair (optional)
              </label>
              <input
                type="text"
                maxLength={28}
                value={editPostFlair}
                onChange={(e) => setEditPostFlair(e.target.value)}
                className="w-full bg-[#14181B] border border-[#2A3036] rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[#40B9F5]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-400 mb-1">
                Gallery Images ({editExistingImages.length + editNewImageFiles.length} total)
              </label>
              {editExistingImages.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {editExistingImages.map((imgUrl, idx) => (
                    <span
                      key={`${imgUrl}-${idx}`}
                      className="inline-flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-full bg-[#181C1F] text-neutral-300"
                    >
                      <span>Image {idx + 1}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setEditExistingImages(editExistingImages.filter((_, i) => i !== idx))
                        }
                        className="text-red-400 hover:text-red-300"
                      >
                        Ã—
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <label className="flex items-center gap-2 bg-[#14181B] border border-dashed border-[#2A3036] hover:border-[#40B9F5] rounded-xl px-3 py-2 text-xs text-neutral-300 cursor-pointer">
                <ImageIcon className="w-4 h-4 text-[#40B9F5]" />
                <span>
                  {editNewImageFiles.length > 0
                    ? `${editNewImageFiles.length} new image(s) selected`
                    : "Add more images..."}
                </span>
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={(e) => setEditNewImageFiles(Array.from(e.target.files || []))}
                  className="hidden"
                />
              </label>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-400 mb-1">
                External Link (optional)
              </label>
              <input
                type="url"
                value={editPostUrl}
                onChange={(e) => setEditPostUrl(e.target.value)}
                className="w-full bg-[#14181B] border border-[#2A3036] rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[#40B9F5]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-400 mb-1">
                Body Text
              </label>
              <textarea
                rows={4}
                value={editPostBody}
                onChange={(e) => setEditPostBody(e.target.value)}
                className="w-full bg-[#14181B] border border-[#2A3036] rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[#40B9F5]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-400 mb-1">
                Category *
              </label>
              <select
                value={newPostCategory}
                onChange={(e) => setNewPostCategory(e.target.value)}
                className="w-full bg-[#14181B] border border-[#2A3036] rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[#40B9F5]"
              >
                {CATEGORY_TAGS.map((cat) => (
                  <option key={cat.slug} value={cat.slug}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-400 mb-1">
                Extra Tags (comma-separated)
              </label>
              <input
                type="text"
                value={editPostTags}
                onChange={(e) => setEditPostTags(e.target.value)}
                className="w-full bg-[#14181B] border border-[#2A3036] rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[#40B9F5]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingPostId(null)}
                className="px-4 py-2 bg-[#181C1F] hover:bg-[#22272B] text-neutral-300 text-xs font-semibold rounded-full"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingPostEdit}
                className="px-4 py-2 bg-[#40B9F5] hover:bg-[#27A6E6] disabled:opacity-50 text-black text-xs font-bold rounded-full"
              >
                {savingPostEdit ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      )}

      {isAuthOpen && (
        <div
          onClick={() => setIsAuthOpen(false)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleAuthSubmit}
            className="bg-[#0E1113] border border-[#22272B] rounded-2xl w-full max-w-sm p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">
                {authMode === "register" ? "Create Account" : "Log In"}
              </h3>
              <button
                type="button"
                onClick={() => setIsAuthOpen(false)}
                className="text-neutral-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {authError && (
              <div className="p-2.5 rounded-lg bg-red-500/15 border border-red-500/40 text-xs text-red-400">
                {authError}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-neutral-400 mb-1">Username</label>
              <input
                type="text"
                required
                value={authUsername}
                onChange={(e) => setAuthUsername(e.target.value)}
                placeholder="anon_builder"
                className="w-full bg-[#14181B] border border-[#2A3036] rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[#40B9F5]"
              />
            </div>

                        {authMode === "register" && (
              <div>
                <label className="block text-xs font-semibold text-neutral-400 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full bg-[#14181B] border border-[#2A3036] rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[#40B9F5]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-neutral-400 mb-1">Password</label>
              <input
                type="password"
                required
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                placeholder="Min 6 characters"
                className="w-full bg-[#14181B] border border-[#2A3036] rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[#40B9F5]"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-[#40B9F5] hover:bg-[#27A6E6] text-black text-xs font-bold rounded-full"
            >
              {authMode === "register" ? "Create Account" : "Log In"}
            </button>

            <div className="text-center text-xs text-neutral-400">
              {authMode === "register" ? (
                <>
                  Already have a handle?{" "}
                  <button
                    type="button"
                    onClick={() => setAuthMode("login")}
                    className="text-[#40B9F5] hover:underline font-semibold"
                  >
                    Log In
                  </button>
                </>
              ) : (
                <>
                  Need an account?{" "}
                  <button
                    type="button"
                    onClick={() => setAuthMode("register")}
                    className="text-[#40B9F5] hover:underline font-semibold"
                  >
                    Sign Up
                  </button>
                </>
              )}
            </div>
          </form>
        </div>
      )}

      {selectedPost && (
        <div
          onClick={() => setSelectedPostId(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-start justify-center overflow-y-auto p-4 sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#0E1113] border border-[#22272B] rounded-2xl w-full max-w-3xl p-5 sm:p-6 my-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#22272B] pb-3 mb-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-400">
                <span className="font-bold text-[#63C6F7]">b/{selectedPost.board}</span>
                <span>•</span>
                <button
                  onClick={() => {
                    setSelectedPostId(null);
                setActiveProfile(null);
                    openUserProfile(selectedPost.author);
                  }}
                  className="hover:text-[#40B9F5] hover:underline text-neutral-200 font-medium"
                >
                  u/{selectedPost.author}
                </button>
                <span>•</span>
                <span>{timeAgo(selectedPost.createdAt)}</span>
                {selectedPost.locked && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 text-[10px] font-semibold">
                    <Lock className="w-2.5 h-2.5" /> Locked
                  </span>
                )}
              </div>
              <button
                onClick={() => setSelectedPostId(null)}
                className="p-1.5 rounded-full hover:bg-[#181C1F] text-neutral-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <h2 className="text-xl font-bold text-white mb-2">{selectedPost.title}</h2>
            <GalleryBox
              images={selectedPost.images}
              title={selectedPost.title}
              maxHeightClass="max-h-[500px]"
            />
            {selectedPost.poll && (
              <PollBox
                postId={selectedPost.id}
                poll={selectedPost.poll}
                onVoteOption={handlePollVote}
              />
            )}
            {selectedPost.url && (
              <a
                href={selectedPost.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-sm text-[#40B9F5] hover:underline mb-3"
              >
                <ExternalLink className="w-4 h-4" />
                {selectedPost.url}
              </a>
            )}
            {selectedPost.body && (
              <MarkdownText content={selectedPost.body} className="text-sm text-neutral-300 mb-4" />
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 py-2.5 px-3 bg-[#14181B] rounded-xl mb-5">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => handleVote("post", selectedPost.id, 1)}
                    className={`p-1 rounded-full hover:bg-[#22272B] ${
                      selectedPost.userVote === 1 ? "text-[#40B9F5]" : "text-neutral-400"
                    }`}
                  >
                    <ArrowBigUp className="w-5 h-5 fill-current" />
                  </button>
                  <span className="text-sm font-bold text-neutral-100">
                    {selectedPost.upvotes - selectedPost.downvotes}
                  </span>
                  <button
                    onClick={() => handleVote("post", selectedPost.id, -1)}
                    className={`p-1 rounded-full hover:bg-[#22272B] ${
                      selectedPost.userVote === -1 ? "text-indigo-400" : "text-neutral-400"
                    }`}
                  >
                    <ArrowBigDown className="w-5 h-5 fill-current" />
                  </button>
                </div>
                <span className="text-xs text-neutral-400">
                  {countAllComments(selectedPost.comments)} comments
                </span>
              </div>

              <div className="flex items-center gap-1.5 text-xs">
                {(["best", "top", "new", "controversial"] as const).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => setCommentSortBy(mode)}
                    className={`px-2.5 py-1 rounded-full capitalize font-medium ${
                      commentSortBy === mode
                        ? "bg-[#22272B] text-[#63C6F7]"
                        : "text-neutral-400 hover:text-neutral-200"
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            {selectedPost.locked ? (
              <div className="mb-5 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-center gap-2">
                <Lock className="w-4 h-4 shrink-0" />
                <span>This thread is locked. New comments and replies are disabled.</span>
              </div>
            ) : (
              <form onSubmit={handleAddRootComment} className="mb-6 space-y-2.5">
                <textarea
                  rows={3}
                  value={rootCommentText}
                  onChange={(e) => setRootCommentText(e.target.value)}
                  placeholder={
                    user
                      ? `Add a comment as u/${user.username}...`
                      : "Log in to join the thread..."
                  }
                  className="w-full bg-[#14181B] border border-[#2A3036] focus:border-[#40B9F5] rounded-xl p-3 text-sm text-neutral-100 focus:outline-none"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#40B9F5] hover:bg-[#27A6E6] text-black text-xs font-bold rounded-full flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" /> Comment
                  </button>
                </div>
              </form>
            )}

            <div className="border-t border-[#22272B] pt-4">
              {selectedPost.comments.length === 0 ? (
                <p className="text-center text-sm text-neutral-500 py-6">
                  No comments yet. Start the discussion above.
                </p>
              ) : (
                selectedPost.comments.map((comment) => (
                  <CommentItem
                    key={comment.id}
                    comment={comment}
                    currentUsername={user?.username}
                    postLocked={selectedPost.locked}
                    onVote={(cid, dir) => handleVote("comment", cid, dir)}
                    onReply={handleAddReply}
                    onEditComment={handleEditComment}
                    onDeleteComment={handleDeleteComment}
                    onOpenUser={(u) => {
                      setSelectedPostId(null);
                setActiveProfile(null);
                      openUserProfile(u);
                    }}
                  />
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {isCreatePostOpen && (
        <div
          onClick={() => {
            setIsCreatePostOpen(false);
            setCrosspostSource(null);
          }}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreatePost}
            className="bg-[#0E1113] border border-[#22272B] rounded-2xl w-full max-w-lg p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">
                {crosspostSource
                  ? `Crosspost from b/${crosspostSource.board}`
                  : "Create Post"}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setIsCreatePostOpen(false);
                  setCrosspostSource(null);
                }}
                className="text-neutral-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {postFormError && (
              <div className="p-2.5 rounded-lg bg-red-500/15 border border-red-500/40 text-xs text-red-400">
                {postFormError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-neutral-400">Board</label>
                  <span className="text-[11px] text-[#40B9F5] font-medium">b/{newPostBoard}</span>
                </div>
                <div className="relative">
                  <input
                    type="text"
                    value={boardSearchQuery}
                    onFocus={() => setIsBoardDropdownOpen(true)}
                    onBlur={() => setTimeout(() => setIsBoardDropdownOpen(false), 150)}
                    onChange={(e) => { setBoardSearchQuery(e.target.value); setIsBoardDropdownOpen(true); }}
                    placeholder={`Search boards (current: b/${newPostBoard})...`}
                    className="w-full bg-[#14181B] border border-[#2A3036] rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[#40B9F5]"
                  />
                  {isBoardDropdownOpen && (
                    <div className="absolute z-30 mt-1 w-full max-h-48 overflow-y-auto rounded-xl border border-[#2A3036] bg-[#0E1113] shadow-xl divide-y divide-[#1A1F24]">
                      {boards
                        .filter((b) => {
                          const q = boardSearchQuery.trim().toLowerCase().replace(/^b\//, "");
                          if (!q) return true;
                          return b.slug.toLowerCase().includes(q) || (b.name || "").toLowerCase().includes(q);
                        })
                        .slice(0, 40)
                        .map((b) => {
                          const isFav = favoriteBoardSlugs.includes(b.slug);
                          const isSelected = newPostBoard === b.slug;
                          return (
                            <div
                              key={b.slug}
                              className={`flex items-center justify-between px-3 py-1.5 text-xs ${isSelected ? "bg-[#40B9F5]/15 text-white" : "text-neutral-200 hover:bg-[#14181B]"}`}
                            >
                              <button
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => { setNewPostBoard(b.slug); setBoardSearchQuery(""); setIsBoardDropdownOpen(false); }}
                                className="flex-1 text-left truncate py-0.5"
                              >
                                b/{b.slug}
                              </button>
                              <button
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => toggleFavoriteBoard(b.slug)}
                                title={isFav ? "Remove from favorites" : "Add to favorites"}
                                className={`ml-2 px-1 ${isFav ? "text-amber-400" : "text-neutral-500 hover:text-neutral-300"}`}
                              >
                                {isFav ? "?" : "?"}
                              </button>
                            </div>
                          );
                        })}
                    </div>
                  )}
                </div>
                <div className="mt-2">
                  <label className="block text-[11px] font-semibold text-neutral-400 mb-1">Favorites</label>
                  <select
                    value={favoriteBoardSlugs.includes(newPostBoard) ? newPostBoard : ""}
                    onChange={(e) => { if (e.target.value) { setNewPostBoard(e.target.value); setBoardSearchQuery(""); } }}
                    className="w-full bg-[#14181B] border border-[#2A3036] rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#40B9F5]"
                  >
                    <option value="">Jump to a favorite board...</option>
                    {boards
                      .filter((b) => favoriteBoardSlugs.includes(b.slug))
                      .map((b) => (
                        <option key={b.slug} value={b.slug}>? b/{b.slug}</option>
                      ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-400 mb-1">Category *</label>
                <select
                  value={newPostCategory}
                  onChange={(e) => setNewPostCategory(e.target.value)}
                  className="w-full bg-[#14181B] border border-[#2A3036] rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[#40B9F5]"
                >
                  {CATEGORY_TAGS.map((cat) => (
                    <option key={cat.slug} value={cat.slug}>{cat.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-400 mb-1">Title *</label>
              <input
                type="text"
                required
                value={newPostTitle}
                onChange={(e) => setNewPostTitle(e.target.value)}
                placeholder="Title"
                className="w-full bg-[#14181B] border border-[#2A3036] rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[#40B9F5]"
              />
            </div>

            <details className="rounded-xl border border-[#22272B] bg-[#14181B]/60 px-3 py-2">
              <summary className="text-xs font-semibold text-neutral-300 cursor-pointer select-none">
                Add flair and tags
              </summary>
              <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  maxLength={28}
                  value={newPostFlair}
                  onChange={(e) => setNewPostFlair(e.target.value)}
                  placeholder="Flair (Discussion, Hot Take...)"
                  className="w-full bg-[#0E1113] border border-[#2A3036] rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#40B9F5]"
                />
                <input
                  type="text"
                  value={newPostTags}
                  onChange={(e) => setNewPostTags(e.target.value)}
                  placeholder="Tags (tech, unpopular, general)"
                  className="w-full bg-[#0E1113] border border-[#2A3036] rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#40B9F5]"
                />
              </div>
            </details>

            <div>
              <label className="block text-xs font-semibold text-neutral-400 mb-1">Link (optional)</label>
              <input
                type="url"
                value={newPostUrl}
                onChange={(e) => { const v = e.target.value; setNewPostUrl(v); if (!v.trim()) { setLastPreviewedUrl(""); setLinkPreviewImageUrl(""); setLinkPreviewStatus(""); } }}
                placeholder="https://..."
                className="w-full bg-[#14181B] border border-[#2A3036] rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[#40B9F5]"
                onPaste={(e) => { const pasted = e.clipboardData.getData("text"); if (pasted) { setLastPreviewedUrl(""); setTimeout(() => fetchLinkPreview(pasted), 50); } }}
                onBlur={() => fetchLinkPreview(newPostUrl)} />
              {(loadingLinkPreview || linkPreviewStatus) && (
                <div className="mt-1.5 flex items-center gap-2 text-xs text-neutral-400">
                  {linkPreviewImageUrl && (
                    <img src={linkPreviewImageUrl} alt="" className="w-10 h-7 object-cover rounded border border-[#2A3036]" onError={(e) => { e.currentTarget.style.display = "none"; }} />
                  )}
                  <span>{loadingLinkPreview ? "Fetching link preview..." : linkPreviewStatus}</span>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-400 mb-1">Body</label>
              <textarea
                rows={3}
                value={newPostBody}
                onChange={(e) => setNewPostBody(e.target.value)}
                placeholder="Write something..."
                className="w-full bg-[#14181B] border border-[#2A3036] rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[#40B9F5]"
              />
            </div>

            {!crosspostSource && (
              <div className="flex flex-wrap gap-2">
                <details className="flex-1 min-w-[200px] rounded-xl border border-[#22272B] bg-[#14181B]/60 px-3 py-2">
                  <summary className="text-xs font-semibold text-neutral-300 cursor-pointer select-none">
                    Images ({newPostImages.length}/8)
                  </summary>
                  <label className="mt-2 flex items-center gap-2 bg-[#0E1113] border border-dashed border-[#2A3036] hover:border-[#40B9F5] rounded-lg px-3 py-2 text-xs text-neutral-300 cursor-pointer">
                    <span>{newPostImages.length > 0 ? `${newPostImages.length} selected` : "Choose images..."}</span>
                    <input
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={(e) => setNewPostImages(Array.from(e.target.files || []))}
                      className="hidden"
                    />
                  </label>
                </details>
                <details className="flex-1 min-w-[200px] rounded-xl border border-[#22272B] bg-[#14181B]/60 px-3 py-2">
                  <summary className="text-xs font-semibold text-neutral-300 cursor-pointer select-none">
                    Poll (optional)
                  </summary>
                  <div className="mt-2 space-y-1.5">
                    {pollOptionsInput.map((opt, idx) => (
                      <div key={idx} className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={opt}
                          onChange={(e) => {
                            const next = [...pollOptionsInput];
                            next[idx] = e.target.value;
                            setPollOptionsInput(next);
                          }}
                          placeholder={`Option ${idx + 1}`}
                          className="flex-1 bg-[#0E1113] border border-[#2A3036] rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none focus:border-[#40B9F5]"
                        />
                        {pollOptionsInput.length > 2 && (
                          <button
                            type="button"
                            onClick={() => setPollOptionsInput(pollOptionsInput.filter((_, i) => i !== idx))}
                            className="text-[11px] text-neutral-500 hover:text-red-400 px-1"
                          >
                            ?
                          </button>
                        )}
                      </div>
                    ))}
                    {pollOptionsInput.length < 6 && (
                      <button
                        type="button"
                        onClick={() => setPollOptionsInput([...pollOptionsInput, ""])}
                        className="text-[11px] text-[#40B9F5] hover:underline font-semibold"
                      >
                        + Add option
                      </button>
                    )}
                  </div>
                </details>
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setIsCreatePostOpen(false);
                  setCrosspostSource(null);
                }}
                className="px-4 py-2 bg-[#181C1F] hover:bg-[#22272B] text-neutral-300 text-xs font-semibold rounded-full"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={publishing}
                className="px-4 py-2 bg-[#40B9F5] hover:bg-[#27A6E6] disabled:opacity-50 text-black text-xs font-bold rounded-full"
              >
                {publishing ? "Publishing..." : "Post"}
              </button>
            </div>
          </form>
        </div>
      )}

      {isCreateBoardOpen && (
        <div
          onClick={() => setIsCreateBoardOpen(false)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreateBoard}
            className="bg-[#0E1113] border border-[#22272B] rounded-2xl w-full max-w-md p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Start a Board</h3>
              <button
                type="button"
                onClick={() => setIsCreateBoardOpen(false)}
                className="text-neutral-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {boardFormError && (
              <div className="p-2.5 rounded-lg bg-red-500/15 border border-red-500/40 text-xs text-red-400">
                {boardFormError}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-neutral-400 mb-1">
                Board Slug
              </label>
              <div className="flex items-center bg-[#14181B] border border-[#2A3036] rounded-xl px-3 py-2">
                <span className="text-neutral-500 text-sm mr-1">b/</span>
                <input
                  type="text"
                  required
                  value={newBoardSlug}
                  onChange={(e) => setNewBoardSlug(e.target.value)}
                  placeholder="gaming"
                  className="bg-transparent text-sm text-white w-full focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-400 mb-1">
                Description
              </label>
              <input
                type="text"
                value={newBoardDesc}
                onChange={(e) => setNewBoardDesc(e.target.value)}
                placeholder="What is this board about?"
                className="w-full bg-[#14181B] border border-[#2A3036] rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[#40B9F5]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsCreateBoardOpen(false)}
                className="px-4 py-2 bg-[#181C1F] hover:bg-[#22272B] text-neutral-300 text-xs font-semibold rounded-full"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-[#40B9F5] hover:bg-[#27A6E6] text-black text-xs font-bold rounded-full"
              >
                Create Board
              </button>
            </div>
          </form>
        </div>
      )}
          {isSettingsOpen && (
        <div
          onClick={() => setIsSettingsOpen(false)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#0E1113] border border-[#22272B] rounded-2xl w-full max-w-md p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Account Settings</h3>
              <button
                type="button"
                onClick={() => setIsSettingsOpen(false)}
                className="text-neutral-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {settingsStatus && (
              <div className="p-2.5 rounded-lg bg-[#14181B] border border-[#2A3036] text-xs text-[#63C6F7]">
                {settingsStatus}
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-neutral-400 mb-1">Profile Flair</label>
              <input
                type="text"
                maxLength={40}
                value={settingsFlairInput}
                onChange={(e) => setSettingsFlairInput(e.target.value)}
                placeholder="Optional flair"
                className="w-full bg-[#14181B] border border-[#2A3036] rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[#40B9F5]"
              />
            </div>
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => {
                  try { window.localStorage.removeItem("dailybanter_favorite_boards"); } catch {}
                  setFavoriteBoardSlugs(["open-floor"]);
                  setSettingsStatus("Favorite boards reset to b/open-floor.");
                }}
                className="text-xs text-neutral-400 hover:text-white"
              >
                Reset favorite boards
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsSettingsOpen(false)}
                  className="px-3 py-1.5 rounded-xl border border-[#2A3036] text-xs text-neutral-300"
                >
                  Close
                </button>
                <button
                  type="button"
                  disabled={savingSettings}
                  onClick={async () => {
                    setSavingSettings(true);
                    setSettingsStatus("");
                    try {
                      const res = await fetch("/api/profile", {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ flair: settingsFlairInput.trim() }),
                      });
                      const data = await safeJson(res);
                      if (!res.ok) {
                        setSettingsStatus(data.error || "Failed to save settings.");
                        return;
                      }
                      if (activeProfile && user && activeProfile.username === user.username) {
                        setActiveProfile({ ...activeProfile, flair: data.flair ?? settingsFlairInput.trim() });
                      }
                      setSettingsStatus("Settings saved.");
                    } finally {
                      setSavingSettings(false);
                    }
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-[#40B9F5] text-black font-semibold text-xs disabled:opacity-60"
                >
                  {savingSettings ? "Saving..." : "Save"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
</div>
  );
}

