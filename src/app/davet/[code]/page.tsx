import type { Metadata } from "next";
import { Suspense } from "react";
import { Logo } from "@/components/brand/logo";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/card";
import { getCurrentUser } from "@/features/auth/session";
import { ROLE_LABELS } from "@/features/guilds/permissions";
import { acceptInviteAction } from "@/features/invites/actions";
import { AcceptInvite } from "@/features/invites/components/accept-invite";
import { getInvitePreview } from "@/features/invites/queries";
import { INVITE_PROBLEM_LABELS } from "@/features/invites/rules";

export const metadata: Metadata = { title: "Lonca daveti", robots: { index: false } };

export default function InvitePage({ params }: PageProps<"/davet/[code]">) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-4 py-10">
      <div className="mb-8">
        <Logo />
      </div>
      <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-6 text-center shadow-xl shadow-black/30">
        <Suspense fallback={<Skeleton className="h-48" />}>
          <Invite params={params} />
        </Suspense>
      </div>
    </main>
  );
}

async function Invite({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const preview = /^[a-z0-9]{6,32}$/.test(code) ? await getInvitePreview(code) : null;
  if (!preview) {
    return (
      <>
        <h1 className="mb-2 text-lg font-bold">Davet bulunamadı</h1>
        <p className="text-sm text-muted">Link hatalı olabilir. Lonca liderinden yeni bir davet iste.</p>
      </>
    );
  }

  const user = await getCurrentUser();
  const next = encodeURIComponent(`/davet/${code}`);

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">Bir loncaya davet edildin</p>
      <div>
        <h1 className="text-2xl font-bold">{preview.guildName}</h1>
        <p className="mt-1 text-sm text-muted">
          {preview.gameName}
          {preview.serverName ? ` · ${preview.serverName}` : ""} · {preview.memberCount} üye
        </p>
      </div>
      <div>
        <Badge tone="accent">{ROLE_LABELS[preview.invite.role]} olarak</Badge>
      </div>
      {preview.problem ? (
        <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
          {INVITE_PROBLEM_LABELS[preview.problem]}
        </p>
      ) : user ? (
        <AcceptInvite action={acceptInviteAction.bind(null, code)} />
      ) : (
        <div className="flex flex-col gap-2">
          <ButtonLink href={`/kayit?next=${next}`}>Kayıt ol ve katıl</ButtonLink>
          <ButtonLink href={`/giris?next=${next}`} variant="secondary">
            Hesabım var, giriş yap
          </ButtonLink>
        </div>
      )}
    </div>
  );
}
