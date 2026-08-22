import type { Metadata } from "next";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Reset Password - OrderFlow",
};

export default function ResetPasswordPage() {
  return (
    <Card className="p-8">
      <div className="mb-6 text-center">
        <h1 className="text-xl font-semibold text-ink">Atur password baru</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Buat password baru untuk akun kamu.
        </p>
      </div>
      <ResetPasswordForm />
    </Card>
  );
}
