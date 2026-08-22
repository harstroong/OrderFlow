import type { Metadata } from "next";
import { RegisterForm } from "@/components/auth/register-form";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Daftar - OrderFlow",
};

export default function RegisterPage() {
  return (
    <Card className="p-8">
      <div className="mb-6 text-center">
        <h1 className="text-xl font-semibold text-ink">Buat akun OrderFlow</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Mulai jual produk digital kamu hari ini.
        </p>
      </div>
      <RegisterForm />
    </Card>
  );
}
