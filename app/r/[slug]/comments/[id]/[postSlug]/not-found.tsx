import Link from "next/link";

export default function PostNotFound() {
  return (
    <main className="min-h-screen bg-[#060809] text-neutral-100 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-[#0E1113] border border-[#22272B] rounded-2xl p-6 text-center space-y-4">
        <h1 className="text-xl font-bold text-white">Post Not Found</h1>
        <p className="text-sm text-neutral-400">
          This post may have been removed, deleted, or the link is no longer valid.
        </p>
        <Link
          href="/"
          className="inline-flex items-center justify-center px-4 py-2 rounded-full bg-[#40B9F5] hover:bg-[#27A6E6] text-black text-xs font-bold"
        >
          Back to DailyBanter
        </Link>
      </div>
    </main>
  );
}