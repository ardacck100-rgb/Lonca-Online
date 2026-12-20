import { router } from "expo-router";
import { View } from "react-native";
import { Banner, Button, Card, ErrorState, Loading, Text } from "@/components/ui";
import { ROLE_LABELS } from "@/features/guilds/permissions";
import { rpc } from "@/lib/api";
import { space } from "@/lib/theme";
import { useSubmit } from "@/lib/use-form";
import { useQuery } from "@/lib/use-query";

export { parseInviteCode } from "./parse";

const PROBLEMS: Record<string, string> = {
  revoked: "Bu davet iptal edilmiş.",
  expired: "Bu davetin süresi dolmuş.",
  exhausted: "Bu davetin kullanım hakkı dolmuş.",
};

/** Davet kodunun önizlemesi ve katılma düğmesi. */
export function InvitePreview({ code }: { code: string }) {
  const q = useQuery(async () => {
    const res = await rpc("get_invite", { p_code: code });
    if (res.error) throw new Error(res.error.message);
    return res.data[0] ?? null;
  }, [code]);
  const form = useSubmit();

  if (q.loading) return <Loading />;
  if (q.error) return <ErrorState message={q.error} onRetry={q.reload} />;
  const invite = q.data;
  if (!invite) return <ErrorState message="Bu davet kodu bulunamadı. Kodu kontrol et." />;

  async function accept() {
    const guildId = await form.submit(() => rpc("accept_invite", { p_code: code }));
    if (guildId) router.replace({ pathname: "/lonca/[id]", params: { id: guildId } });
  }

  const problem = invite.problem ? PROBLEMS[invite.problem] : null;

  return (
    <Card style={{ gap: space.md }}>
      <Text variant="small">Seni bir loncaya davet ettiler</Text>
      <Text variant="title">{invite.guild_name}</Text>
      <Text variant="muted">
        {invite.game_name}
        {invite.server_name ? ` · ${invite.server_name}` : ""} · {invite.member_count} üye
      </Text>
      {invite.placeholder_name ? (
        <Text>
          Listede <Text style={{ fontWeight: "700" }}>{invite.placeholder_name}</Text> olarak duruyorsun. Katılınca
          karakterlerin ve katılımların hesabına geçer.
        </Text>
      ) : (
        <Text>Rolün: {ROLE_LABELS[invite.role]}</Text>
      )}
      <Banner message={form.formError} />
      <View style={{ marginTop: space.sm }}>
        {invite.already_member ? (
          <Button
            title="Loncaya git"
            onPress={() => router.replace({ pathname: "/lonca/[id]", params: { id: invite.guild_id } })}
          />
        ) : problem ? (
          <Banner message={problem} />
        ) : (
          <Button title="Loncaya katıl" onPress={accept} loading={form.pending} />
        )}
      </View>
    </Card>
  );
}
