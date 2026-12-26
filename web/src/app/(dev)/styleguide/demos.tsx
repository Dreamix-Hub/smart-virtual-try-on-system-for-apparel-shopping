"use client";

import * as React from "react";
import { ArrowRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldHint, Label } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";

export function LoadingButtonDemo() {
  const [loading, setLoading] = React.useState(false);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        loading={loading}
        loadingLabel="Generating try-on"
        onClick={() => {
          setLoading(true);
          setTimeout(() => setLoading(false), 2000);
        }}
      >
        <Sparkles aria-hidden="true" /> Generate try-on
      </Button>
      <Button variant="secondary" loading>
        Always loading
      </Button>
      <span className="text-sm text-muted-foreground">
        Click the first button: it shows a spinner for 2s and keeps its width.
      </span>
    </div>
  );
}

export function FormDemo() {
  const [email, setEmail] = React.useState("");
  const [submitted, setSubmitted] = React.useState(false);
  const emailError =
    submitted && !/^\S+@\S+\.\S+$/.test(email)
      ? "Enter an email address like name@example.com."
      : undefined;

  return (
    <form
      noValidate
      className="grid gap-6 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        setSubmitted(true);
      }}
    >
      <Field error={emailError}>
        <Label>Email</Label>
        <Input
          type="email"
          autoComplete="email"
          placeholder="name@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <FieldHint>We send your try-on results here.</FieldHint>
        <FieldError />
      </Field>

      <Field>
        <Label>Garment type</Label>
        <Select defaultValue="" placeholder="Choose a garment">
          <option value="kurta">Kurta</option>
          <option value="sherwani">Sherwani</option>
          <option value="waistcoat">Waistcoat</option>
          <option value="shalwar-kameez">Shalwar kameez</option>
        </Select>
      </Field>

      <Field className="sm:col-span-2">
        <Label optional>Notes for the stylist</Label>
        <Textarea placeholder="e.g. I usually wear a medium in kurtas." />
      </Field>

      <Field error="This field always shows an error, for review.">
        <Label>Error state</Label>
        <Input defaultValue="Bad value" />
        <FieldError />
      </Field>

      <Field>
        <Label>Disabled</Label>
        <Input disabled defaultValue="Can't edit this" />
      </Field>

      <div className="sm:col-span-2">
        <Button type="submit">
          Submit <ArrowRight aria-hidden="true" />
        </Button>
      </div>
    </form>
  );
}
