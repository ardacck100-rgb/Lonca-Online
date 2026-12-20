import type { Metadata } from "next";
import { Suspense } from "react";
import { Card, PageHeader, Skeleton } from "@/components/ui/card";
import { CreateGuildForm } from "@/features/guilds/components/create-guild-form";
import { listGameTemplates } from "@/features/guilds/queries";

export const metadata: Metadata = { title: "Lonca kur" };

export default function NewGuildPage() {
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Lonca kur" description="Oyununu seç; sınıflar ve level aralığı otomatik gelir." />
      <Card className="p-5">
        <Suspense fallback={<Skeleton className="h-96" />}>
          <Form />
        </Suspense>
      </Card>
    </div>
  );
}

async function Form() {
  const templates = await listGameTemplates();
  return <CreateGuildForm templates={templates} />;
}
