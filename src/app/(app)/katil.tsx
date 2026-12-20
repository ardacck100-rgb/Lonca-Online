import { useState } from "react";
import { Button, Card, Screen, Text, TextField } from "@/components/ui";
import { InvitePreview, parseInviteCode } from "@/features/invites/invite-preview";
import { space } from "@/lib/theme";

export default function JoinScreen() {
  const [input, setInput] = useState("");
  const [code, setCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function check() {
    const parsed = parseInviteCode(input);
    if (parsed.length < 6) return setError("Davet kodu en az 6 karakter.");
    setError(null);
    setCode(parsed);
  }

  return (
    <Screen>
      <Card style={{ gap: space.lg }}>
        <Text variant="muted">Lonca liderinin gönderdiği kodu ya da mesajın tamamını yapıştır.</Text>
        <TextField
          label="Davet kodu"
          value={input}
          onChangeText={(v) => {
            setInput(v);
            setCode(null);
          }}
          error={error}
          autoCapitalize="characters"
          autoCorrect={false}
          placeholder="ör. K7M2PQ9A"
          onSubmitEditing={check}
        />
        <Button title="Daveti göster" variant="secondary" onPress={check} />
      </Card>
      {code ? <InvitePreview code={code} /> : null}
    </Screen>
  );
}
