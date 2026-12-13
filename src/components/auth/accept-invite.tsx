"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2 } from "lucide-react";
import { AuthHeading, AuthShell } from "./auth-shell";
import { Button } from "@/components/ui/button";
import { Input, PasswordInput } from "@/components/ui/form";
import { Card } from "@/components/ui/data";
import { NotificationBanner } from "@/components/ui/feedback";
import { BrandMonogram } from "@/components/brand/logo";
import { post, ApiError } from "@/lib/api";
import { passwordRules } from "@/lib/password";

const schema = z
  .object({
    name: z.string().trim().min(2, "Enter your full name.").max(80),
    password: passwordRules,
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords don't match." });
type Values = z.infer<typeof schema>;

export function AcceptInvite({ token, email, name, business, brandColor, jobTitle }: { token: string; email: string; name: string; business: string; brandColor: string; jobTitle: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name, password: "", confirm: "" },
  });
  const onSubmit = handleSubmit(async (v) => {
    setError(null);
    try {
      const r = await post<{ redirect: string }>("/api/auth/accept-invite", { token, name: v.name, password: v.password });
      router.push(r.redirect);
      router.refresh();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't activate your account. Try again.");
    }
  });
  return (
    <AuthShell>
      <AuthHeading title={`Join ${business}`} description="Choose a password to activate your QueueFlow account." />
      <Card className="mb-6 flex items-center gap-4 p-4">
        <BrandMonogram name={business} color={brandColor} className="size-12" />
        <div className="min-w-0 text-sm">
          <p className="font-semibold text-fg">{business}</p>
          <p className="text-muted">Role: {jobTitle}</p>
        </div>
      </Card>
      <form noValidate className="space-y-4" onSubmit={onSubmit}>
        {error && <NotificationBanner tone="error" title="Couldn't activate your account">{error}</NotificationBanner>}
        <Input label="Full name" autoComplete="name" error={errors.name?.message} {...register("name")} />
        <Input label="Email" value={email} readOnly disabled hint="Your email is set by the invitation." />
        <PasswordInput label="Password" autoComplete="new-password" hint="At least 10 characters, with an uppercase letter and a number." error={errors.password?.message} {...register("password")} />
        <PasswordInput label="Confirm password" autoComplete="new-password" error={errors.confirm?.message} {...register("confirm")} />
        <Button type="submit" variant="primary" size="lg" className="w-full" loading={isSubmitting} icon={<CheckCircle2 className="size-5" />}>Activate account</Button>
      </form>
    </AuthShell>
  );
}
