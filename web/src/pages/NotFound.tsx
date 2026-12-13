import { LinkButton } from "../components/ui";

export default function NotFound() {
  return (
    <div className="py-20 text-center">
      <p className="font-display text-6xl font-semibold text-sun">0 pts</p>
      <p className="mt-4 text-lg">This page is somewhere in the ocean.</p>
      <div className="mt-6">
        <LinkButton to="/" variant="sun">
          Back to base camp
        </LinkButton>
      </div>
    </div>
  );
}
