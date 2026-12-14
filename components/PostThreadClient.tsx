"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowBigUp,
  ArrowBigDown,
  MessageSquare,
  Share2,
  Check,
  ExternalLink,
  Lock,
  Send,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Reply,
  Home,
  Flame,
  Newspaper,
  Compass,
  Plus,
  MoreHorizontal,
  Search,
  Calendar,
  Globe,
  PanelLeft,
  X,
  ShieldCheck,
} from "lucide-react";

type VoteDirection = 1 | -1 | 0;
type CommentSortOption = "best" | "top" | "new" | "controversial";

export interface ThreadCommentNode {
  id: string;
  author: string;
  authorFlair?: string | null;
  body: string;
  createdAt: number;
  editedAt?: number | null;
  upvotes: number;
  downvotes: number;
  userVote: VoteDirection;
  replies: ThreadCommentNode[];
}

export interface SidebarBoardItem {
  slug: string;
  name: string;
}

export interface ThreadPostData {
  id: string;
  boardSlug: string;
  boardName: string;
  boardDescription: string;
  boardCreatedAt: number;
  boardPostCount: number;
  canonicalPath: string;
  title: string;
  body: string;
  url?: string | null;
  images: string[];
  flair?: string | null;
  locked: boolean;
  isSpam: boolean;
  author: string;
  authorFlair?: string | null;
  createdAt: number;
  editedAt?: number | null;
  upvotes: number;
  downvotes: number;
  userVote: VoteDirection;
  comments: ThreadCommentNode[];
}

function formatTimeAgo(timestamp: number): string {
  const seconds = Math.max(1, Math.floor((Date.now() - timestamp) / 1000));
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function formatCreatedDate(timestamp: number): string {
  try {
    return new Date(timestamp).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return "";
  }
}

function countComments(nodes: ThreadCommentNode[]): number {
  return nodes.reduce((sum, node) => sum + 1 + countComments(node.replies), 0);
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const tokenRegex = /(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  const parts = text.split(tokenRegex).filter(Boolean);

  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return (
        <em key={idx} className="italic text-neutral-200">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-[#181C1F] text-[#63C6F7] font-mono text-[12px]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
    if (linkMatch) {
      return (
        <a
          key={idx}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#40B9F5] hover:underline break-all"
        >
          {linkMatch[1]}
        </a>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function RichMarkdownBody({ content, className = "" }: { content: string; className?: string }) {
  const blocks = useMemo(() => {
    const lines = content.replace(/\r\n/g, "\n").split("\n");
    const out: Array<
      | { type: "p"; lines: string[] }
      | { type: "ul"; items: string[] }
      | { type: "ol"; items: string[] }
      | { type: "h"; level: number; text: string }
    > = [];

    let currentP: string[] = [];
    let currentUl: string[] = [];
    let currentOl: string[] = [];

    const flushP = () => {
      if (currentP.length > 0) {
        out.push({ type: "p", lines: [...currentP] });
        currentP = [];
      }
    };
    const flushUl = () => {
      if (currentUl.length > 0) {
        out.push({ type: "ul", items: [...currentUl] });
        currentUl = [];
      }
    };
    const flushOl = () => {
      if (currentOl.length > 0) {
        out.push({ type: "ol", items: [...currentOl] });
        currentOl = [];
      }
    };
    const flushAll = () => {
      flushP();
      flushUl();
      flushOl();
    };

    for (const rawLine of lines) {
      const line = rawLine.trimEnd();
      if (!line.trim()) {
        flushAll();
        continue;
      }

      const headingMatch = line.match(/^(#{1,3})\s+(.+)$/);
      if (headingMatch) {
        flushAll();
        out.push({
          type: "h",
          level: headingMatch[1].length,
          text: headingMatch[2].trim(),
        });
        continue;
      }

      const ulMatch = line.match(/^\s*[-*•]\s+(.+)$/);
      if (ulMatch) {
        flushP();
        flushOl();
        currentUl.push(ulMatch[1].trim());
        continue;
      }

      const olMatch = line.match(/^\s*\d+[.)]\s+(.+)$/);
      if (olMatch) {
        flushP();
        flushUl();
        currentOl.push(olMatch[1].trim());
        continue;
      }

      flushUl();
      flushOl();
      currentP.push(line.trim());
    }

    flushAll();
    return out;
  }, [content]);

  return (
    <div className={`space-y-3 text-[14px] leading-relaxed text-[#D7DCE0] ${className}`}>
      {blocks.map((block, i) => {
        if (block.type === "h") {
          const cls =
            block.level === 1
              ? "text-lg font-bold text-white pt-1"
              : block.level === 2
              ? "text-base font-bold text-white pt-1"
              : "text-sm font-bold text-white pt-0.5";
          return (
            <div key={i} className={cls}>
              {renderInlineMarkdown(block.text)}
            </div>
          );
        }
        if (block.type === "ul") {
          return (
            <ul key={i} className="list-disc pl-6 space-y-1.5 marker:text-neutral-400">
              {block.items.map((item, j) => (
                <li key={j} className="pl-1">
                  {renderInlineMarkdown(item)}
                </li>
              ))}
            </ul>
          );
        }
        if (block.type === "ol") {
          return (
            <ol key={i} className="list-decimal pl-6 space-y-1.5 marker:text-neutral-400">
              {block.items.map((item, j) => (
                <li key={j} className="pl-1">
                  {renderInlineMarkdown(item)}
                </li>
              ))}
            </ol>
          );
        }
        return (
          <p key={i} className="break-words">
            {block.lines.map((ln, idx) => (
              <React.Fragment key={idx}>
                {idx > 0 && <br />}
                {renderInlineMarkdown(ln)}
              </React.Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}

function sortComments(list: ThreadCommentNode[], mode: CommentSortOption): ThreadCommentNode[] {
  const copy = [...list].sort((a, b) => {
    const scoreA = a.upvotes - a.downvotes;
    const scoreB = b.upvotes - b.downvotes;
    if (mode === "new") return b.createdAt - a.createdAt;
    if (mode === "top") return scoreB - scoreA;
    if (mode === "controversial") {
      const totalA = a.upvotes + a.downvotes;
      const totalB = b.upvotes + b.downvotes;
      const balA = totalA ? Math.min(a.upvotes, a.downvotes) / Math.max(a.upvotes, a.downvotes, 1) : 0;
      const balB = totalB ? Math.min(b.upvotes, b.downvotes) / Math.max(b.upvotes, b.downvotes, 1) : 0;
      return totalB * balB - totalA * balA;
    }
    const hoursA = Math.max(0, (Date.now() - a.createdAt) / 3600000);
    const hoursB = Math.max(0, (Date.now() - b.createdAt) / 3600000);
    return scoreB / Math.pow(hoursB + 2, 0.8) - scoreA / Math.pow(hoursA + 2, 0.8);
  });

  return copy.map((node) => ({
    ...node,
    replies: sortComments(node.replies, mode),
  }));
}

function updateCommentVoteInTree(
  nodes: ThreadCommentNode[],
  commentId: string,
  nextVote: VoteDirection,
  prevVote: VoteDirection
): ThreadCommentNode[] {
  return nodes.map((node) => {
    let upvotes = node.upvotes;
    let downvotes = node.downvotes;
    let userVote = node.userVote;

    if (node.id === commentId) {
      if (prevVote === 1) upvotes = Math.max(0, upvotes - 1);
      if (prevVote === -1) downvotes = Math.max(0, downvotes - 1);
      if (nextVote === 1) upvotes += 1;
      if (nextVote === -1) downvotes += 1;
      userVote = nextVote;
    }

    return {
      ...node,
      upvotes,
      downvotes,
      userVote,
      replies: updateCommentVoteInTree(node.replies, commentId, nextVote, prevVote),
    };
  });
}

function appendReplyToTree(
  nodes: ThreadCommentNode[],
  parentId: string,
  newReply: ThreadCommentNode
): ThreadCommentNode[] {
  return nodes.map((node) => {
    if (node.id === parentId) {
      return {
        ...node,
        replies: [newReply, ...node.replies],
      };
    }
    if (node.replies.length > 0) {
      return {
        ...node,
        replies: appendReplyToTree(node.replies, parentId, newReply),
      };
    }
    return node;
  });
}

function findCommentVote(nodes: ThreadCommentNode[], commentId: string): VoteDirection {
  for (const n of nodes) {
    if (n.id === commentId) return n.userVote;
    const found = findCommentVote(n.replies, commentId);
    if (found !== 0) return found;
  }
  return 0;
}

export default function PostThreadClient({
  initialPost,
  boards = [],
  currentUsername,
}: {
  initialPost: ThreadPostData;
  boards?: SidebarBoardItem[];
  currentUsername: string | null;
}) {
  const router = useRouter();
  const [post, setPost] = useState<ThreadPostData>(initialPost);
  const [sortMode, setSortMode] = useState<CommentSortOption>("best");
  const [visibleRootsCount, setVisibleRootsCount] = useState<number>(20);
  const [rootCommentBody, setRootCommentBody] = useState("");
  const [submittingRoot, setSubmittingRoot] = useState(false);
  const [replyTargetId, setReplyTargetId] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState("");
  const [submittingReply, setSubmittingReply] = useState(false);
  const [collapsedIds, setCollapsedIds] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [navCollapsed, setNavCollapsed] = useState(false);
  const [scopeToBoard, setScopeToBoard] = useState(true);
  const [ruleOpen, setRuleOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [imgIndex, setImgIndex] = useState(0);

  const sortedRoots = useMemo(() => sortComments(post.comments, sortMode), [post.comments, sortMode]);
  const visibleRoots = useMemo(
    () => sortedRoots.slice(0, visibleRootsCount),
    [sortedRoots, visibleRootsCount]
  );
  const totalCommentCount = useMemo(() => countComments(post.comments), [post.comments]);

  function handleBackToFeed() {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/");
    }
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = searchQuery.trim();
    const params = new URLSearchParams();
    if (scopeToBoard) params.set("board", post.boardSlug);
    if (q) params.set("q", q);
    const queryStr = params.toString();
    router.push(queryStr ? `/?${queryStr}` : "/");
  }

  async function handlePostVote(dir: 1 | -1) {
    setErrorMsg("");
    const prevVote = post.userVote;
    const nextVote: VoteDirection = prevVote === dir ? 0 : dir;

    setPost((prev) => {
      let up = prev.upvotes;
      let down = prev.downvotes;
      if (prevVote === 1) up = Math.max(0, up - 1);
      if (prevVote === -1) down = Math.max(0, down - 1);
      if (nextVote === 1) up += 1;
      if (nextVote === -1) down += 1;
      return { ...prev, upvotes: up, downvotes: down, userVote: nextVote };
    });

    try {
      const res = await fetch("/api/vote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetType: "post", targetId: post.id, value: nextVote }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setErrorMsg(data.error || "Sign in to vote.");
        setPost((prev) => ({
          ...prev,
          upvotes: initialPost.upvotes,
          downvotes: initialPost.downvotes,
          userVote: prevVote,
        }));
      }
    } catch {
      setErrorMsg("Network error while voting.");
    }
  }

  async function handleCommentVote(commentId: string, dir: 1 | -1) {
    setErrorMsg("");
    const prevVote = findCommentVote(post.comments, commentId);
    const nextVote: VoteDirection = prevVote === dir ? 0 : dir;

    setPost((prev) => ({
      ...prev,
      comments: updateCommentVoteInTree(prev.comments, commentId, nextVote, prevVote),
    }));

    try {
      const res = await fetch("/api/vote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetType: "comment", targetId: commentId, value: nextVote }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setErrorMsg(data.error || "Sign in to vote on comments.");
        setPost((prev) => ({
          ...prev,
          comments: updateCommentVoteInTree(prev.comments, commentId, prevVote, nextVote),
        }));
      }
    } catch {
      setErrorMsg("Network error while voting.");
    }
  }

  async function handleRootCommentSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!rootCommentBody.trim()) return;
    setErrorMsg("");
    setSubmittingRoot(true);
    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postId: post.id, body: rootCommentBody.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || "Could not post comment.");
        return;
      }
      const created: ThreadCommentNode = {
        id: data.commentId || `tmp-${Date.now()}`,
        author: currentUsername || "you",
        body: rootCommentBody.trim(),
        createdAt: Date.now(),
        upvotes: 1,
        downvotes: 0,
        userVote: 1,
        replies: [],
      };
      setPost((prev) => ({ ...prev, comments: [created, ...prev.comments] }));
      setRootCommentBody("");
    } catch {
      setErrorMsg("Network error while posting comment.");
    } finally {
      setSubmittingRoot(false);
    }
  }

  async function handleReplySubmit(e: React.FormEvent, parentId: string) {
    e.preventDefault();
    if (!replyBody.trim()) return;
    setErrorMsg("");
    setSubmittingReply(true);
    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          postId: post.id,
          parentId,
          body: replyBody.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || "Could not post reply.");
        return;
      }
      const created: ThreadCommentNode = {
        id: data.commentId || `tmp-${Date.now()}`,
        author: currentUsername || "you",
        body: replyBody.trim(),
        createdAt: Date.now(),
        upvotes: 1,
        downvotes: 0,
        userVote: 1,
        replies: [],
      };
      setPost((prev) => ({
        ...prev,
        comments: appendReplyToTree(prev.comments, parentId, created),
      }));
      setReplyBody("");
      setReplyTargetId(null);
    } catch {
      setErrorMsg("Network error while posting reply.");
    } finally {
      setSubmittingReply(false);
    }
  }

  function handleShare() {
    const fullUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}${post.canonicalPath}`
        : post.canonicalPath;
    navigator.clipboard?.writeText(fullUrl).catch(() => {});
    setCopied(true);
    setMenuOpen(false);
    setTimeout(() => setCopied(false), 1800);
  }

  function renderCommentNode(node: ThreadCommentNode, depth = 0) {
    const isCollapsed = !!collapsedIds[node.id];
    const netScore = node.upvotes - node.downvotes;

    return (
      <div
        key={node.id}
        className={`${depth > 0 ? "ml-3 sm:ml-5 pl-3 border-l border-[#22272B]" : ""} py-2.5`}
      >
        <div className="flex items-center gap-1.5 text-xs text-neutral-400">
          <button
            type="button"
            onClick={() =>
              setCollapsedIds((prev) => ({ ...prev, [node.id]: !prev[node.id] }))
            }
            className="text-neutral-500 hover:text-neutral-200"
            aria-label={isCollapsed ? "Expand comment" : "Collapse comment"}
          >
            {isCollapsed ? (
              <ChevronRight className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
          <span className="font-semibold text-neutral-200">u/{node.author}</span>
          {node.authorFlair && (
            <span className="px-1.5 py-0.5 rounded bg-[#181C1F] text-[#63C6F7] text-[10px]">
              {node.authorFlair}
            </span>
          )}
          <span aria-hidden="true">&middot;</span>
          <span>{formatTimeAgo(node.createdAt)}</span>
          {isCollapsed && (
            <span className="text-[11px] text-neutral-500 italic">
              (collapsed, {countComments(node.replies)} replies)
            </span>
          )}
        </div>

        {!isCollapsed && (
          <>
            <div className="mt-1">
              <RichMarkdownBody content={node.body} />
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-neutral-400">
              <div className="inline-flex items-center gap-1 bg-[#14181B] border border-[#22272B] rounded-full px-1.5 py-0.5">
                <button
                  type="button"
                  onClick={() => handleCommentVote(node.id, 1)}
                  className={
                    node.userVote === 1
                      ? "text-[#40B9F5]"
                      : "text-neutral-400 hover:text-white"
                  }
                  aria-label="Upvote comment"
                >
                  <ArrowBigUp className="w-4 h-4 fill-current" />
                </button>
                <span className="font-semibold text-neutral-200">{netScore}</span>
                <button
                  type="button"
                  onClick={() => handleCommentVote(node.id, -1)}
                  className={
                    node.userVote === -1
                      ? "text-indigo-400"
                      : "text-neutral-400 hover:text-white"
                  }
                  aria-label="Downvote comment"
                >
                  <ArrowBigDown className="w-4 h-4 fill-current" />
                </button>
              </div>

              {!post.locked && (
                <button
                  type="button"
                  onClick={() => {
                    setReplyTargetId((prev) => (prev === node.id ? null : node.id));
                    setReplyBody("");
                  }}
                  className="inline-flex items-center gap-1 hover:text-white"
                >
                  <Reply className="w-3.5 h-3.5" />
                  Reply
                </button>
              )}
            </div>

            {replyTargetId === node.id && !post.locked && (
              <form
                onSubmit={(e) => handleReplySubmit(e, node.id)}
                className="mt-2 space-y-2"
              >
                <textarea
                  rows={2}
                  value={replyBody}
                  onChange={(e) => setReplyBody(e.target.value)}
                  placeholder={
                    currentUsername
                      ? `Reply as u/${currentUsername}...`
                      : "Log in to reply..."
                  }
                  className="w-full bg-[#14181B] border border-[#2A3036] focus:border-[#40B9F5] rounded-xl p-2.5 text-xs text-neutral-100 focus:outline-none"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setReplyTargetId(null)}
                    className="px-3 py-1 rounded-full text-xs text-neutral-400 hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingReply}
                    className="px-3.5 py-1 rounded-full bg-[#40B9F5] hover:bg-[#27A6E6] text-black text-xs font-bold"
                  >
                    {submittingReply ? "Posting..." : "Reply"}
                  </button>
                </div>
              </form>
            )}

            {node.replies.length > 0 && (
              <div className="mt-1">
                {node.replies.map((reply) => renderCommentNode(reply, depth + 1))}
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  const netPostScore = post.upvotes - post.downvotes;
  const activeImg = post.images[imgIndex] || null;
  const boardInitial = (post.boardSlug[0] || "r").toUpperCase();

  return (
    <div className="min-h-screen bg-[#0B0D0E] text-neutral-100 flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 h-14 bg-[#0E1113]/95 backdrop-blur border-b border-[#22272B] px-3 sm:px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setNavCollapsed((v) => !v)}
            className="p-2 rounded-full hover:bg-[#181C1F] text-neutral-300"
            aria-label="Toggle navigation sidebar"
          >
            <PanelLeft className="w-4 h-4" />
          </button>
          <Link href="/" className="flex items-center gap-2 font-extrabold tracking-tight text-white">
            <span className="w-7 h-7 rounded-full bg-[#40B9F5] text-black flex items-center justify-center text-xs font-black">
              DB
            </span>
            <span className="text-base hidden sm:inline">DailyBanter</span>
          </Link>
        </div>

        {/* Search Pill with Community Scope Chip */}
        <form onSubmit={handleSearchSubmit} className="flex-1 max-w-2xl">
          <div className="flex items-center bg-[#181C1F] hover:bg-[#1E2328] focus-within:bg-[#14181B] border border-[#262C32] focus-within:border-[#40B9F5] rounded-full pl-3 pr-3 py-1 gap-2 transition-colors">
            <Search className="w-4 h-4 text-neutral-400 shrink-0 pointer-events-none" />
            {scopeToBoard && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#242A30] text-[11px] font-semibold text-neutral-100 shrink-0">
                <span>r/{post.boardSlug}</span>
                <button
                  type="button"
                  onClick={() => setScopeToBoard(false)}
                  className="text-neutral-400 hover:text-white"
                  aria-label={`Search all communities instead of r/${post.boardSlug}`}
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={scopeToBoard ? `Search in r/${post.boardSlug}` : "Search DailyBanter"}
              className="w-full bg-transparent text-sm text-neutral-100 placeholder:text-neutral-400 focus:outline-none py-0.5"
            />
          </div>
        </form>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/?compose=1"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#181C1F] hover:bg-[#22272B] border border-[#262C32] text-xs font-semibold text-neutral-100"
          >
            <Plus className="w-4 h-4 text-[#40B9F5]" />
            <span className="hidden md:inline">Create</span>
          </Link>
          {currentUsername ? (
            <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-full bg-[#181C1F] border border-[#22272B] text-xs text-neutral-200">
              u/{currentUsername}
            </span>
          ) : (
            <Link
              href="/"
              className="hidden sm:inline-flex items-center px-3 py-1.5 rounded-full bg-[#40B9F5] hover:bg-[#27A6E6] text-black text-xs font-bold"
            >
              Log In
            </Link>
          )}
        </div>
      </header>

      {/* Main 3-Column Body */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto flex">
        {/* Left Navigation Rail */}
        {!navCollapsed && (
          <aside className="hidden lg:flex w-56 shrink-0 flex-col border-r border-[#1C2126] px-2.5 py-3.5 gap-4 sticky top-14 h-[calc(100vh-3.5rem)] overflow-y-auto">
            <nav className="space-y-0.5 text-sm">
              <Link
                href="/"
                className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-[#161A1D] text-neutral-200 font-medium"
              >
                <Home className="w-4 h-4 text-neutral-400" />
                Home
              </Link>
              <Link
                href="/?sort=hot"
                className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-[#161A1D] text-neutral-200 font-medium"
              >
                <Flame className="w-4 h-4 text-neutral-400" />
                Popular
              </Link>
              <Link
                href="/?category=news"
                className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-[#161A1D] text-neutral-200 font-medium"
              >
                <Newspaper className="w-4 h-4 text-neutral-400" />
                News
              </Link>
              <Link
                href="/?explore=1"
                className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-[#161A1D] text-neutral-200 font-medium"
              >
                <Compass className="w-4 h-4 text-neutral-400" />
                Explore
              </Link>
              <Link
                href="/?compose=1"
                className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-[#161A1D] text-neutral-200 font-medium"
              >
                <Plus className="w-4 h-4 text-neutral-400" />
                Create post
              </Link>
            </nav>

            <div className="border-t border-[#1C2126] pt-3 space-y-1">
              <p className="px-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                Communities
              </p>
              {(boards.length > 0
                ? boards
                : [{ slug: post.boardSlug, name: post.boardName }]
              ).map((b) => {
                const isCurrent = b.slug.toLowerCase() === post.boardSlug.toLowerCase();
                const letter = (b.slug[0] || "r").toUpperCase();
                return (
                  <Link
                    key={b.slug}
                    href={`/?board=${encodeURIComponent(b.slug)}`}
                    className={`flex items-center gap-2.5 px-3 py-1.5 rounded-xl text-xs transition-colors ${
                      isCurrent
                        ? "bg-[#181E24] border border-[#2A333C] text-white font-semibold"
                        : "hover:bg-[#161A1D] text-neutral-300 font-medium"
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
                        isCurrent
                          ? "bg-[#40B9F5]/20 text-[#63C6F7]"
                          : "bg-[#22272C] text-neutral-300"
                      }`}
                    >
                      {letter}
                    </span>
                    <span className="truncate">r/{b.slug}</span>
                  </Link>
                );
              })}
            </div>
          </aside>
        )}

        {/* Center Thread + Right Community Card */}
        <main className="flex-1 px-3 sm:px-6 py-4 grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_320px] gap-6 max-w-6xl mx-auto">
          <div className="space-y-4 min-w-0">
            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-xs text-red-200">
                {errorMsg}
              </div>
            )}

            <article className="bg-[#0E1113] border border-[#1E2328] rounded-2xl p-4 sm:p-5 space-y-3">
              {/* Compact Back Circle + Avatar + Board + Time + Author + Menu Row */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={handleBackToFeed}
                    className="w-8 h-8 rounded-full bg-[#181C1F] hover:bg-[#22282E] border border-[#262C32] flex items-center justify-center text-neutral-200 shrink-0"
                    aria-label="Back to feed"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className="w-7 h-7 rounded-full bg-[#242B32] text-[#63C6F7] flex items-center justify-center text-xs font-bold shrink-0">
                    {boardInitial}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-neutral-400 min-w-0">
                    <Link
                      href={`/?board=${encodeURIComponent(post.boardSlug)}`}
                      className="font-bold text-neutral-100 hover:underline"
                    >
                      r/{post.boardSlug}
                    </Link>
                    <span aria-hidden="true">&middot;</span>
                    <time dateTime={new Date(post.createdAt).toISOString()}>
                      {formatTimeAgo(post.createdAt)}
                    </time>
                    <span aria-hidden="true">&middot;</span>
                    <span className="text-neutral-300 truncate">u/{post.author}</span>
                    {post.locked && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 text-[10px] font-semibold">
                        <Lock className="w-3 h-3" /> Locked
                      </span>
                    )}
                  </div>
                </div>

                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => setMenuOpen((o) => !o)}
                    className="p-1.5 rounded-full hover:bg-[#181C1F] text-neutral-400 hover:text-white"
                    aria-label="More post options"
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </button>
                  {menuOpen && (
                    <div className="absolute right-0 mt-1 w-40 rounded-xl bg-[#14181B] border border-[#262C32] shadow-lg py-1 z-20 text-xs">
                      <button
                        type="button"
                        onClick={handleShare}
                        className="w-full text-left px-3 py-2 hover:bg-[#1E2429] text-neutral-200"
                      >
                        Copy post link
                      </button>
                      <Link
                        href={`/?board=${encodeURIComponent(post.boardSlug)}`}
                        className="block px-3 py-2 hover:bg-[#1E2429] text-neutral-200"
                      >
                        View community
                      </Link>
                    </div>
                  )}
                </div>
              </div>

              <h1 className="text-lg sm:text-xl font-bold text-white leading-snug">
                {post.title}
              </h1>

              {activeImg && (
                <div className="relative rounded-xl overflow-hidden border border-[#22272B] bg-[#090B0C]">
                  <img
                    src={activeImg}
                    alt={post.title}
                    loading={imgIndex === 0 ? "eager" : "lazy"}
                    className="w-full max-h-[500px] object-contain"
                  />
                  {post.images.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setImgIndex((i) => (i - 1 + post.images.length) % post.images.length)
                        }
                        className="absolute left-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-black/75 text-white border border-[#2A3036]"
                        aria-label="Previous image"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setImgIndex((i) => (i + 1) % post.images.length)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-black/75 text-white border border-[#2A3036]"
                        aria-label="Next image"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                      <span className="absolute bottom-2 right-2 px-2.5 py-0.5 rounded-full bg-black/80 text-xs font-semibold">
                        {imgIndex + 1} / {post.images.length}
                      </span>
                    </>
                  )}
                </div>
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
                    className="inline-flex items-center gap-1.5 max-w-full min-w-0 text-xs sm:text-sm text-[#40B9F5] hover:underline"
                  >
                    <ExternalLink className="w-4 h-4 shrink-0" />
                    <span className="truncate">{urlLabel}</span>
                  </a>
                );
              })()}

              {post.body && <RichMarkdownBody content={post.body} />}

              <div className="pt-1.5 flex flex-wrap items-center gap-2 text-xs">
                <div className="inline-flex items-center gap-1.5 bg-[#181C1F] border border-[#242A30] rounded-full px-2.5 py-1">
                  <button
                    type="button"
                    onClick={() => handlePostVote(1)}
                    className={
                      post.userVote === 1 ? "text-[#40B9F5]" : "text-neutral-400 hover:text-white"
                    }
                    aria-label="Upvote post"
                  >
                    <ArrowBigUp className="w-5 h-5 fill-current" />
                  </button>
                  <span className="font-bold text-neutral-100">{netPostScore}</span>
                  <button
                    type="button"
                    onClick={() => handlePostVote(-1)}
                    className={
                      post.userVote === -1 ? "text-indigo-400" : "text-neutral-400 hover:text-white"
                    }
                    aria-label="Downvote post"
                  >
                    <ArrowBigDown className="w-5 h-5 fill-current" />
                  </button>
                </div>

                <div className="inline-flex items-center gap-1.5 bg-[#181C1F] border border-[#242A30] rounded-full px-3 py-1.5 text-neutral-300">
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>{totalCommentCount}</span>
                </div>

                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center gap-1.5 bg-[#181C1F] hover:bg-[#22282E] border border-[#242A30] rounded-full px-3 py-1.5 text-neutral-300"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Share2 className="w-3.5 h-3.5" />
                  )}
                  <span>{copied ? "Copied" : "Share"}</span>
                </button>
              </div>
            </article>

            {/* Comments Section */}
            <section className="bg-[#0E1113] border border-[#1E2328] rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-white">
                  Comments ({totalCommentCount})
                </h2>
                <div className="flex items-center gap-1 text-xs">
                  {(["best", "top", "new", "controversial"] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setSortMode(mode)}
                      className={`px-2.5 py-1 rounded-full capitalize font-medium ${
                        sortMode === mode
                          ? "bg-[#22272B] text-[#63C6F7]"
                          : "text-neutral-400 hover:text-neutral-200"
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              {post.locked ? (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
                  This thread is locked. New comments and replies are disabled.
                </div>
              ) : currentUsername ? (
                <form onSubmit={handleRootCommentSubmit} className="space-y-2.5">
                  <textarea
                    rows={3}
                    value={rootCommentBody}
                    onChange={(e) => setRootCommentBody(e.target.value)}
                    placeholder={`Add a comment as u/${currentUsername}...`}
                    className="w-full bg-[#14181B] border border-[#2A3036] focus:border-[#40B9F5] rounded-xl p-3 text-sm text-neutral-100 focus:outline-none"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={submittingRoot}
                      className="px-4 py-2 rounded-full bg-[#40B9F5] hover:bg-[#27A6E6] text-black text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {submittingRoot ? "Posting..." : "Comment"}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="p-3.5 rounded-xl bg-[#14181B] border border-[#22272B] flex items-center justify-between gap-3 text-xs">
                  <span className="text-neutral-300">Log in on the feed to comment or vote.</span>
                  <Link
                    href="/"
                    className="px-3.5 py-1.5 rounded-full bg-[#40B9F5] text-black font-bold shrink-0"
                  >
                    Go to Login
                  </Link>
                </div>
              )}

              <div className="divide-y divide-[#1A1F24]">
                {visibleRoots.length === 0 ? (
                  <p className="py-6 text-center text-sm text-neutral-500">
                    No comments yet. Start the thread above.
                  </p>
                ) : (
                  visibleRoots.map((root) => renderCommentNode(root, 0))
                )}
              </div>

              {sortedRoots.length > visibleRootsCount && (
                <div className="pt-2 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setVisibleRootsCount((c) => c + 20)}
                    className="px-4 py-2 rounded-full bg-[#14181B] hover:bg-[#1C2126] border border-[#22272B] text-xs font-semibold text-[#63C6F7]"
                  >
                    Load more comments ({sortedRoots.length - visibleRootsCount} remaining)
                  </button>
                </div>
              )}
            </section>
          </div>

          {/* Right Community Card */}
          <aside className="space-y-3.5">
            <div className="bg-[#121518] border border-[#1E2328] rounded-2xl overflow-hidden">
              <div className="h-12 bg-gradient-to-r from-[#172631] via-[#131C24] to-[#19222B] border-b border-[#1E2328]" />
              <div className="p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 -mt-7">
                  <div className="flex items-end gap-2 min-w-0">
                    <div className="w-11 h-11 rounded-full bg-[#1A2229] border-2 border-[#121518] text-[#63C6F7] flex items-center justify-center text-base font-extrabold shrink-0">
                      {boardInitial}
                    </div>
                    <Link
                      href={`/?board=${encodeURIComponent(post.boardSlug)}`}
                      className="text-base font-bold text-white hover:underline truncate pb-0.5"
                    >
                      r/{post.boardSlug}
                    </Link>
                  </div>
                  <Link
                    href={`/?board=${encodeURIComponent(post.boardSlug)}`}
                    className="px-3.5 py-1 rounded-full bg-[#40B9F5] hover:bg-[#27A6E6] text-black text-xs font-bold shrink-0 mt-6"
                  >
                    Open Board
                  </Link>
                </div>

                <div>
                  <p className="text-xs font-bold text-neutral-100">{post.boardName}</p>
                  {post.boardDescription && (
                    <p className="mt-1 text-xs text-neutral-400 leading-relaxed">
                      {post.boardDescription}
                    </p>
                  )}
                </div>

                <div className="pt-2 space-y-1.5 text-xs text-neutral-400 border-t border-[#1E2328]">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5 text-neutral-500" />
                    <span>Created {formatCreatedDate(post.boardCreatedAt)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Globe className="w-3.5 h-3.5 text-neutral-500" />
                    <span>Public</span>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-[#1E2328] grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <div className="font-bold text-white">{post.boardPostCount}</div>
                    <div className="text-neutral-500">Total posts</div>
                  </div>
                  <div>
                    <div className="font-bold text-white">{totalCommentCount}</div>
                    <div className="text-neutral-500">Thread replies</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-[#121518] border border-[#1E2328] rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#63C6F7]" />
                  r/{post.boardSlug} Guidelines
                </span>
                <button
                  type="button"
                  onClick={() => setRuleOpen((o) => !o)}
                  className="text-neutral-400 hover:text-white"
                  aria-label="Toggle community guidelines"
                >
                  {ruleOpen ? (
                    <ChevronDown className="w-4 h-4" />
                  ) : (
                    <ChevronRight className="w-4 h-4" />
                  )}
                </button>
              </div>
              {ruleOpen && (
                <div className="space-y-2 text-xs text-neutral-300">
                  <div className="p-2.5 rounded-xl bg-[#0E1113] border border-[#1C2126]">
                    <div className="font-semibold text-white">1. Keep discussions on-topic &amp; civil</div>
                    <p className="mt-1 text-neutral-400 leading-relaxed">
                      Stay focused on r/{post.boardSlug}, avoid spam, and back up claims with context.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </aside>
        </main>
      </div>
    </div>
  );
}