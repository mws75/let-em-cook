import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireAdmin, UnauthenticatedError, ForbiddenError } from "@/lib/auth";
import TicketsBoard from "@/components/tickets/TicketsBoard";

export const metadata: Metadata = {
  title: "Tickets | Let Em Cook!",
  robots: { index: false, follow: false },
};

// Admin-only. Anyone else (signed out or non-admin) gets a 404 so the page's
// existence isn't advertised on a consumer site. The API enforces the same
// check independently.
export default async function TicketsPage() {
  try {
    await requireAdmin();
  } catch (error) {
    if (
      error instanceof UnauthenticatedError ||
      error instanceof ForbiddenError
    ) {
      notFound();
    }
    throw error;
  }

  return <TicketsBoard />;
}
