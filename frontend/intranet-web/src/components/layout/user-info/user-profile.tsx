"use client";

import Image from "next/image";
import {
  Building2,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  User,
} from "lucide-react";
import { Modal } from "@/src/components/ui/modal";
import { Button } from "@/src/components/ui/button";
import type { AuthUser } from "@/src/types/auth.types";

interface UserProfileProps {
  user: AuthUser;
  open: boolean;
  onClose: () => void;
}

export function UserProfile({ user, open, onClose }: UserProfileProps) {
  const fields = [
    {
      label: "Nome completo",
      value: user.nome_completo,
      icon: User,
      color: "text-primary",
      wide: true,
    },
    {
      label: "Login de rede",
      value: user.username,
      icon: ShieldCheck,
      color: "text-secondary",
    },
    {
      label: "Departamento",
      value: user.department,
      icon: Building2,
      color: "text-fourth",
    },
    { label: "E-mail", value: user.email, icon: Mail, color: "text-primary" },
    { label: "Ramal", value: user.ramal, icon: Phone, color: "text-secondary" },
    {
      label: "Unidade",
      value: user.physicalDeliveryOfficeName,
      icon: MapPin,
      color: "text-fourth",
      wide: true,
    },
  ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Perfil do usuário"
      size="lg"
      footer={
        <Button variant="outline" onClick={onClose}>
          Fechar
        </Button>
      }
    >
      <div className="relative overflow-hidden rounded-2xl">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-28 bg-linear-to-r from-primary via-secondary to-third"
        />
        <div className="relative flex flex-col items-center px-4 pb-4 pt-16 text-center">
          <div className="rounded-full bg-white p-2 shadow-lg">
            <Image
              src="/user-default.png"
              alt=""
              width={96}
              height={96}
              className="size-24 rounded-full object-cover"
            />
          </div>
          <p className="mt-4 text-xl font-bold text-slate-900 wrap-break-word">
            {user.nome_completo.trim() || user.username}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Informações do usuário autenticado pelo AD
          </p>
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
        {fields.map(({ label, value, icon: Icon, color, wide }) => (
          <div
            key={label}
            className={`flex items-start gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-4 ${wide ? "md:col-span-2" : ""}`}
          >
            <span
              aria-hidden="true"
              className={`shrink-0 rounded-xl bg-white p-2 shadow-sm ${color}`}
            >
              <Icon className="size-5" />
            </span>
            <div className="min-w-0">
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {label}
              </dt>
              <dd className="mt-1 wrap-break-word text-sm font-semibold text-slate-900">
                {value.trim() || "Não informado"}
              </dd>
            </div>
          </div>
        ))}
      </dl>
      <p className="mt-6 rounded-2xl border border-primary/20 bg-primary/5 p-4 text-center text-xs font-medium text-slate-600">
        Essas informações são carregadas automaticamente do AD e não podem ser
        editadas pela intranet.
      </p>
    </Modal>
  );
}
