import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/login-form";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Masuk - OrderFlow",
};

export default function LoginPage() {
  return (
    <Card className="p-8">
      <div className="mb-6 text-center">
        <h1 className="text-xl font-semibold text-ink">Masuk ke OrderFlow</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Kelola produk digital dan pesanan kamu.
        </p>
      </div>
      <Suspense>
        <LoginForm />
      </Suspense>
    </Card>
  );
}
