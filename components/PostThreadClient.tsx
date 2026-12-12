"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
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

export interface ThreadPostData {
  id: string;
  boardSlug: string;
  boardName: string;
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

function countComments(nodes: ThreadCommentNode[]): number {
  return nodes.reduce((sum, node) => sum + 1 + countComments(node.replies), 0);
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
  currentUsername,
}: {
  initialPost: ThreadPostData;
  currentUsername: string | null;
}) {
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
  const [errorMsg, setErrorMsg] = useState("");
  const [imgIndex, setImgIndex] = useState(0);

  const sortedRoots = useMemo(() => sortComments(post.comments, sortMode), [post.comments, sortMode]);
  const visibleRoots = useMemo(
    () => sortedRoots.slice(0, visibleRootsCount),
    [sortedRoots, visibleRootsCount]
  );
  const totalCommentCount = useMemo(() => countComments(post.comments), [post.comments]);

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
    setTimeout(() => setCopied(false), 1800);
  }

  function renderCommentNode(node: ThreadCommentNode, depth = 0) {
    const isCollapsed = !!collapsedIds[node.id];
    const netScore = node.upvotes - node.downvotes;

    return (
      <div
        key={node.id}
        className={`${depth > 0 ? "ml-3 sm:ml-5 pl-3 border-l border-[#22272B]" : ""} py-3`}
      >
        <div className="flex items-center gap-2 text-xs text-neutral-400">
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
          <span>•</span>
          <span>{formatTimeAgo(node.createdAt)}</span>
          {isCollapsed && (
            <span className="text-[11px] text-neutral-500 italic">
              (collapsed, {countComments(node.replies)} replies)
            </span>
          )}
        </div>

        {!isCollapsed && (
          <>
            <p className="mt-1.5 text-sm text-neutral-200 whitespace-pre-line break-words">
              {node.body}
            </p>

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
                className="mt-2.5 space-y-2"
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

  return (
    <div className="min-h-screen bg-[#060809] text-neutral-100">
      <header className="sticky top-0 z-30 bg-[#0E1113]/95 backdrop-blur border-b border-[#22272B]">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#14181B] hover:bg-[#1C2126] border border-[#22272B] text-xs font-semibold text-neutral-200"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Feed
            </Link>
            <Link
              href={`/?board=${encodeURIComponent(post.boardSlug)}`}
              className="text-sm font-bold text-[#63C6F7] hover:underline truncate"
            >
              r/{post.boardSlug}
            </Link>
          </div>
          <Link href="/" className="text-sm font-extrabold tracking-tight text-white shrink-0">
            DailyBanter
          </Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-5">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-xs text-red-200">
              {errorMsg}
            </div>
          )}

          <article className="bg-[#0E1113] border border-[#22272B] rounded-2xl p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-400">
              <Link
                href={`/?board=${encodeURIComponent(post.boardSlug)}`}
                className="font-bold text-[#63C6F7] hover:underline"
              >
                r/{post.boardSlug}
              </Link>
              <span>•</span>
              <span>Posted by u/{post.author}</span>
              <span>•</span>
              <time dateTime={new Date(post.createdAt).toISOString()}>
                {formatTimeAgo(post.createdAt)}
              </time>
              {post.locked && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 text-[10px] font-semibold">
                  <Lock className="w-3 h-3" /> Locked
                </span>
              )}
            </div>

            <h1 className="text-xl sm:text-2xl font-bold text-white leading-snug">
              {post.title}
            </h1>

            {activeImg && (
              <div className="relative rounded-xl overflow-hidden border border-[#22272B] bg-[#090B0C]">
                <img
                  src={activeImg}
                  alt={post.title}
                  loading={imgIndex === 0 ? "eager" : "lazy"}
                  className="w-full max-h-[520px] object-contain"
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

            {post.url && (
              <a
                href={post.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm text-[#40B9F5] hover:underline break-all"
              >
                <ExternalLink className="w-4 h-4 shrink-0" />
                {post.url}
              </a>
            )}

            {post.body && (
              <div className="text-sm text-neutral-200 whitespace-pre-line leading-relaxed break-words">
                {post.body}
              </div>
            )}

            <div className="pt-3 border-t border-[#22272B] flex flex-wrap items-center gap-3 text-xs">
              <div className="inline-flex items-center gap-1.5 bg-[#14181B] border border-[#22272B] rounded-full px-2.5 py-1">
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

              <div className="inline-flex items-center gap-1.5 bg-[#14181B] border border-[#22272B] rounded-full px-3 py-1.5 text-neutral-300">
                <MessageSquare className="w-3.5 h-3.5" />
                <span>{totalCommentCount} comments</span>
              </div>

              <button
                type="button"
                onClick={handleShare}
                className="inline-flex items-center gap-1.5 bg-[#14181B] hover:bg-[#1C2126] border border-[#22272B] rounded-full px-3 py-1.5 text-neutral-300"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
                <span>{copied ? "Link copied" : "Share"}</span>
              </button>
            </div>
          </article>

          <section className="bg-[#0E1113] border border-[#22272B] rounded-2xl p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-white">
                Discussion ({totalCommentCount})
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
                  placeholder={`Comment as u/${currentUsername}...`}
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

        <aside className="space-y-4">
          <div className="bg-[#0E1113] border border-[#22272B] rounded-2xl p-4 space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wider text-neutral-400">
              Community
            </p>
            <p className="text-base font-bold text-white">r/{post.boardSlug}</p>
            <p className="text-xs text-neutral-400">{post.boardName}</p>
            <Link
              href={`/?board=${encodeURIComponent(post.boardSlug)}`}
              className="mt-2 inline-flex items-center justify-center w-full px-4 py-2 rounded-full bg-[#14181B] hover:bg-[#1C2126] border border-[#22272B] text-xs font-semibold text-neutral-200"
            >
              Browse r/{post.boardSlug}
            </Link>
          </div>
        </aside>
      </main>
    </div>
  );
}