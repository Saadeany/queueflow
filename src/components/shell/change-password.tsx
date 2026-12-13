"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/ui/form";
import { useToast } from "@/components/ui/feedback";
import { Modal } from "@/components/ui/overlay";
import { post } from "@/lib/api";
import { passwordRules } from "@/lib/password";

const schema = z
  .object({ currentPassword: z.string().min(1, "Enter your current password."), newPassword: passwordRules, confirm: z.string() })
  .refine((v) => v.newPassword === v.confirm, { path: ["confirm"], message: "Passwords don't match." })
  .refine((v) => v.newPassword !== v.currentPassword, { path: ["newPassword"], message: "Choose a password you aren't already using." });
type Values = z.infer<typeof schema>;

export function ChangePasswordModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const [serverError, setServerError] = useState<string | null>(null);
  // Clear the previous error each time the dialog opens (state adjusted during render, not in an effect).
  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) setServerError(null);
  }
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(schema) });
  useEffect(() => {
    if (open) reset({ currentPassword: "", newPassword: "", confirm: "" });
  }, [open, reset]);
  const submit = handleSubmit(async (v) => {
    setServerError(null);
    try {
      await post("/api/auth/change-password", { currentPassword: v.currentPassword, newPassword: v.newPassword });
      toast({ tone: "success", title: "Password changed", description: "Your other devices have been signed out." });
      onClose();
    } catch (e) {
      setServerError((e as Error).message);
    }
  });
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Change password"
      description="You'll stay signed in here; other devices are signed out."
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={isSubmitting} onClick={submit}>Change password</Button></>}
    >
      <form noValidate onSubmit={submit} className="space-y-4">
        <PasswordInput label="Current password" autoComplete="current-password" error={errors.currentPassword?.message} {...register("currentPassword")} />
        <PasswordInput label="New password" autoComplete="new-password" hint="At least 10 characters, with an uppercase letter and a number." error={errors.newPassword?.message} {...register("newPassword")} />
        <PasswordInput label="Confirm new password" autoComplete="new-password" error={errors.confirm?.message} {...register("confirm")} />
        {serverError && <p role="alert" className="text-sm text-error-fg">{serverError}</p>}
        <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
      </form>
    </Modal>
  );
}
