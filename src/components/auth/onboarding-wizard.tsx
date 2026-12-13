"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, ArrowRight, Check, PartyPopper, Plus, Trash2 } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Button, buttonClass, IconButton } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form";
import { Card } from "@/components/ui/data";
import { NotificationBanner, PreviewBadge, useToast } from "@/components/ui/feedback";
import { cn } from "@/lib/cn";

const schema = z.object({
  businessName: z.string().trim().min(2, "Enter your business name."),
  businessType: z.string().min(1),
  phone: z.string().trim().max(40),
  branchName: z.string().trim().min(2, "Name your first branch."),
  address: z.string().trim().min(5, "Enter the branch address."),
  timezone: z.string().min(1),
  team: z.array(z.object({ email: z.string().trim().refine((v) => v === "" || /^\S+@\S+\.\S+$/.test(v), "Enter a valid email address."), title: z.string() })),
  displayName: z.string().trim().max(60),
});
type Values = z.infer<typeof schema>;

const STEPS = ["Business", "First branch", "Team", "Display", "Done"];
const FIELDS: (keyof Values)[][] = [["businessName", "businessType", "phone"], ["branchName", "address", "timezone"], ["team"], ["displayName"], []];
const KEY = "qf-onboarding-draft";

export function OnboardingWizard() {
  const toast = useToast();
  const [step, setStep] = useState(0);
  const { register, control, handleSubmit, trigger, getValues, reset, watch, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { businessName: "Nile Roasters", businessType: "cafe", phone: "", branchName: "", address: "", timezone: "Africa/Cairo", team: [{ email: "", title: "Cashier" }], displayName: "Counter Display" },
  });
  const team = useFieldArray({ control, name: "team" });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const d = JSON.parse(raw) as { step: number; values: Values };
        reset(d.values);
        setStep(Math.min(d.step, 3));
      }
    } catch {}
  }, [reset]);

  const save = () => {
    localStorage.setItem(KEY, JSON.stringify({ step, values: getValues() }));
    toast({ tone: "success", title: "Progress saved", description: "You can leave and pick this up later on this device." });
  };
  const next = async () => {
    if (await trigger(FIELDS[step])) setStep((s) => s + 1);
  };
  const finish = handleSubmit(() => {
    localStorage.removeItem(KEY);
    setStep(4);
  });
  const name = watch("businessName");

  return (
    <div className="min-h-dvh">
      <header className="flex h-16 items-center justify-between border-b border-line bg-surface px-5 sm:px-10">
        <Logo />
        <PreviewBadge>Preview — setup is not saved to a tenant</PreviewBadge>
      </header>
      <main id="main" className="mx-auto max-w-2xl px-4 py-8 sm:py-12">
        <ol aria-label="Setup progress" className="mb-8 flex items-center">
          {STEPS.map((s, i) => (
            <li key={s} className="flex flex-1 items-center last:flex-none" aria-current={i === step ? "step" : undefined}>
              <span className="flex flex-col items-center gap-1.5">
                <span className={cn("inline-flex size-9 items-center justify-center rounded-full border-2 text-sm font-semibold", i < step ? "border-primary bg-primary text-primary-fg" : i === step ? "border-primary bg-primary-soft text-primary-text" : "border-line-strong text-muted")}>
                  {i < step ? <Check className="size-4" strokeWidth={3} /> : i + 1}
                </span>
                <span className={cn("text-xs font-medium", i === step ? "text-fg" : "text-muted")}>{s}</span>
              </span>
              {i < STEPS.length - 1 && <span className={cn("mx-2 mb-5 h-0.5 flex-1", i < step ? "bg-primary" : "bg-line")} aria-hidden="true" />}
            </li>
          ))}
        </ol>

        <Card className="p-6 sm:p-8">
          <form noValidate onSubmit={(e) => e.preventDefault()} className="space-y-5">
            {step === 0 && (
              <>
                <Heading title="Tell us about your business" desc="This appears on customer tracking pages and your QR displays." />
                <Input label="Business name" required error={errors.businessName?.message} {...register("businessName")} />
                <Select label="Business type" options={[{ value: "cafe", label: "Café / coffee shop" }, { value: "restaurant", label: "Restaurant" }, { value: "fastfood", label: "Fast food" }, { value: "other", label: "Other" }]} {...register("businessType")} />
                <Input label="Contact phone (optional)" type="tel" error={errors.phone?.message} {...register("phone")} />
              </>
            )}
            {step === 1 && (
              <>
                <Heading title="Set up your first branch" desc="You can add more branches later from the owner portal." />
                <Input label="Branch name" required placeholder="e.g. Zamalek" error={errors.branchName?.message} {...register("branchName")} />
                <Input label="Address" required error={errors.address?.message} {...register("address")} />
                <Select label="Time zone" options={[{ value: "Africa/Cairo", label: "Cairo (GMT+2/+3)" }, { value: "Asia/Riyadh", label: "Riyadh (GMT+3)" }, { value: "Asia/Dubai", label: "Dubai (GMT+4)" }, { value: "Europe/London", label: "London" }]} {...register("timezone")} />
              </>
            )}
            {step === 2 && (
              <>
                <Heading title="Invite your team" desc="Optional. Employees use one simple dashboard to create orders and mark them ready." />
                {team.fields.map((f, i) => (
                  <div key={f.id} className="flex items-start gap-2">
                    <div className="flex-1"><Input label={i === 0 ? "Email" : undefined} aria-label={`Team member ${i + 1} email`} type="email" placeholder="name@business.com" error={errors.team?.[i]?.email?.message} {...register(`team.${i}.email`)} /></div>
                    <div className="w-36"><Select label={i === 0 ? "Role" : undefined} aria-label={`Team member ${i + 1} role`} options={["Manager", "Cashier", "Employee"].map((v) => ({ value: v, label: v }))} {...register(`team.${i}.title`)} /></div>
                    <IconButton label={`Remove team member ${i + 1}`} className={i === 0 ? "mt-6" : ""} onClick={() => team.remove(i)} disabled={team.fields.length === 1}><Trash2 className="size-4" /></IconButton>
                  </div>
                ))}
                <Button icon={<Plus className="size-4" />} onClick={() => team.append({ email: "", title: "Cashier" })}>Add another</Button>
              </>
            )}
            {step === 3 && (
              <>
                <Heading title="Plan your first display" desc="Optional. A display is a tablet or monitor facing customers that shows the current order's QR code." />
                <Input label="Display name" hint="After setup, register it under Displays to get a one-time setup link." {...register("displayName")} />
                <NotificationBanner tone="info" title="Display devices are revocable">Each display gets its own credential. You can revoke it at any time.</NotificationBanner>
              </>
            )}
            {step === 4 && (
              <div className="py-4 text-center">
                <span className="qf-pop mx-auto mb-4 inline-flex size-14 items-center justify-center rounded-full bg-ready-soft text-ready-fg"><PartyPopper className="size-7" /></span>
                <h1 className="text-2xl font-semibold text-fg">{name || "Your business"} is ready</h1>
                <p className="mx-auto mt-2 max-w-sm text-sm text-muted">Setup is complete. Sign in to the owner portal to register displays and invite your team.</p>
                <p className="mx-auto mt-3 max-w-sm text-xs text-muted">Preview build: this wizard isn&apos;t connected to tenant provisioning. Use the demo owner account to explore the portal.</p>
                <Link href="/login" className={buttonClass({ variant: "primary", size: "lg", className: "mt-6" })}>Go to sign in</Link>
              </div>
            )}

            {step < 4 && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
                <Button variant="ghost" onClick={save}>Save progress</Button>
                <div className="flex gap-2">
                  {step > 0 && <Button icon={<ArrowLeft className="size-4" />} onClick={() => setStep((s) => s - 1)}>Back</Button>}
                  {step === 2 || step === 3 ? (
                    <Button onClick={step === 3 ? finish : next}>Skip for now</Button>
                  ) : null}
                  {step === 3 ? (
                    <Button variant="primary" onClick={finish}>Finish setup</Button>
                  ) : (
                    <Button variant="primary" onClick={next}>Continue <ArrowRight className="size-4" /></Button>
                  )}
                </div>
              </div>
            )}
          </form>
        </Card>
      </main>
    </div>
  );
}

function Heading({ title, desc }: { title: string; desc: string }) {
  return (
    <div>
      <h1 className="text-xl font-semibold text-fg">{title}</h1>
      <p className="mt-1 text-sm text-muted">{desc}</p>
    </div>
  );
}
