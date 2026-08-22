import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Lupa Password - OrderFlow",
};

export default function ForgotPasswordPage() {
  return (
    <Card className="p-8">
      <div className="mb-6 text-center">
        <h1 className="text-xl font-semibold text-ink">Lupa password?</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Masukkan email akun kamu, kami kirimkan link reset password.
        </p>
      </div>
      <ForgotPasswordForm />
    </Card>
  );
}
