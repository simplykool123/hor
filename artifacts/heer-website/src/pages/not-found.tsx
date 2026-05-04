import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-heer-cream">
      <div className="text-center px-4">
        <p className="font-accent text-heer-gold text-sm uppercase tracking-widest mb-4">404</p>
        <h1 className="font-heading text-4xl text-heer-text mb-3">Page Not Found</h1>
        <p className="font-body text-heer-muted mb-8 max-w-sm mx-auto">
          The page you're looking for doesn't exist. Let's get you back on track.
        </p>
        <Link
          to="/"
          className="inline-flex items-center gap-2 bg-heer-violet text-white font-accent text-sm font-medium px-6 py-3 rounded-lg hover:bg-heer-violet-dark transition-colors"
        >
          Back to Home
        </Link>
      </div>
    </div>
  );
}
