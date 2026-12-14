"use client";

import { ForcePasswordChangeModal } from "@/components/auth/ForcePasswordChangeModal";
import { MercalLogo } from "@/components/shared/MercalLogo";
import { LoginFormValues, loginSchema } from "@/lib/schemas";
import { getRedirectPath, useAuthStore } from "@/modules/auth/auth.store";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Activity,
  AlertCircle,
  Eye,
  EyeOff,
  HeartPulse,
  Lock,
  ShieldCheck,
  User,
} from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";

export default function LoginPage() {
  const router = useRouter();
  const {
    login,
    isLoading,
    error,
    clearError,
    isAuthenticated,
    user,
    isHydrated,
  } = useAuthStore();
  const [showPassword, setShowPassword] = useState(false);

  const requiresPasswordChange = Boolean(
    isAuthenticated &&
    user &&
    (user.mustChangePassword || user.isPasswordExpired),
  );

  useEffect(() => {
    if (isHydrated && isAuthenticated && user && !requiresPasswordChange) {
      router.replace(getRedirectPath(user.role));
    }
  }, [isHydrated, isAuthenticated, user, requiresPasswordChange, router]);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { login: "", password: "" },
  });

  const onSubmit = async (data: LoginFormValues) => {
    const rawLogin = data.login.trim().toLowerCase();
    const loginIdentifier = rawLogin.includes("@")
      ? rawLogin
      : `${rawLogin}@mercal.gob.ve`;
    const success = await login(loginIdentifier, data.password);
    if (success) {
      const loggedUser = useAuthStore.getState().user;
      if (
        loggedUser &&
        !loggedUser.mustChangePassword &&
        !loggedUser.isPasswordExpired
      ) {
        router.push(getRedirectPath(loggedUser.role));
      } else if (!loggedUser) {
        router.push("/");
      }
    }
  };

  return (
    <div className="min-h-screen flex overflow-hidden">
      {requiresPasswordChange && user && (
        <ForcePasswordChangeModal
          onSuccess={() => router.replace(getRedirectPath(user.role))}
        />
      )}
      {/* ── PANEL IZQUIERDO ── */}
      <div className="relative hidden lg:flex lg:w-3/5 flex-col justify-between overflow-hidden">
        {/* Imagen de fondo */}
        <Image
          src="/fondoLogin.webp"
          alt="Fondo SERVICIO MEDICO MERCAL"
          fill
          priority
          className="object-cover object-center"
        />

        {/* Overlay degradado azul cielo con contraste sobre la imagen */}
        <div className="absolute inset-0 bg-linear-to-br from-indigo-800/95 via-indigo-600/75 to-indigo-500/90" />

        {/* Blobs decorativos */}
        <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full bg-sky-300/25 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-32 -right-32 w-96 h-96 rounded-full bg-cyan-300/20 blur-3xl pointer-events-none" />

        {/* Contenido */}
        <div className="relative z-10 flex flex-col justify-between h-full p-10 xl:p-14">
          {/* Parte superior: Logo */}
          <div className="flex flex-col gap-3.5">
            <div className="relative w-36 h-36 shrink-0 drop-shadow-sm transition-transform duration-200 hover:scale-105">
              <MercalLogo size={144} priority className="w-full h-full" />
            </div>
            <div>
              <span className="text-sky-100 font-bold text-2xl xl:text-3xl tracking-tight leading-none block">
                SERVICIO MEDICO MERCAL
              </span>
              <p className="text-sky-300 text-lg font-medium leading-none mt-1.5">
                Sistema de Gestión de Salud
              </p>
            </div>
          </div>

          {/* Centro: Titular principal */}
          <div className="space-y-6">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-sky-500/10 border border-sky-300/60 backdrop-blur-sm">
                <Activity className="w-3.5 h-3.5 text-sky-600" />
                <span className="text-sky-300 text-xs font-medium tracking-wide uppercase">
                  Plataforma Oficial Mercal
                </span>
              </div>
              <h1 className="text-4xl xl:text-5xl font-bold text-sky-100 leading-tight tracking-tight">
                Tu salud,{" "}
                <span className="text-transparent bg-clip-text bg-linear-to-r from-sky-200 to-blue-200">
                  nuestra misión
                </span>
              </h1>
              <p className="text-sky-100 text-lg leading-relaxed max-w-md">
                Gestionamos tus citas médicas con tecnología al servicio del
                bienestar de toda la FAMILIA MERCAL.
              </p>
            </div>

            {/* Feature pills */}
            <div className="flex flex-wrap gap-3">
              {[
                { icon: ShieldCheck, label: "Atención Segura" },
                { icon: Activity, label: "Seguimiento en Tiempo Real" },
                { icon: HeartPulse, label: "Cuidado Integral" },
              ].map(({ icon: Icon, label }) => (
                <div
                  key={label}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/80 backdrop-blur-sm border border-sky-200/80 shadow-xs"
                >
                  <Icon className="w-4 h-4 text-sky-600" />
                  <span className="text-slate-700 text-sm font-medium">
                    {label}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Parte inferior */}
          <div className="flex items-center gap-3">
            <div className="flex -space-x-2">
              {["bg-sky-400", "bg-cyan-400", "bg-blue-400"].map((c, i) => (
                <div
                  key={i}
                  className={`w-8 h-8 rounded-full ${c} border-2 border-white flex items-center justify-center`}
                >
                  <User className="w-3.5 h-3.5 text-white" />
                </div>
              ))}
            </div>
            <p className="text-sky-300 text-sm">
              Miles de familias atendidas cada día
            </p>
          </div>
        </div>
      </div>
      {/* ── PANEL DERECHO ── */}
      <div className="flex-1 flex flex-col justify-start lg:justify-center items-center bg-white relative overflow-y-auto py-8 sm:py-12">
        {/* Ambient light glow */}
        <div className="absolute top-1/4 right-10 w-96 h-96 rounded-full bg-sky-100/70 blur-[120px] pointer-events-none" />
        <div className="absolute bottom-10 left-10 w-80 h-80 rounded-full bg-cyan-100/60 blur-[100px] pointer-events-none" />

        <div className="relative z-10 w-full max-w-md px-6 sm:px-8 py-10">
          {/* Logo solo en móvil */}
          <div className="flex flex-col lg:hidden items-center justify-center gap-3.5 mb-8">
            <div className="relative w-24 h-24 shrink-0 drop-shadow-sm transition-transform duration-200 hover:scale-105">
              <MercalLogo size={96} priority className="w-full h-full" />
            </div>
            <div className="text-center">
              <span className="text-slate-900 font-bold text-xl tracking-tight block">
                SERVICIO MEDICO MERCAL
              </span>
              <p className="text-xs text-slate-500 mt-0.5">
                Sistema de Gestión de Salud
              </p>
            </div>
          </div>

          {/* Encabezado */}
          <div className="mb-8 text-left">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Iniciar Sesión
            </h2>
          </div>

          <form
            onSubmit={handleSubmit(onSubmit)}
            className="space-y-6"
            id="login-form"
            noValidate
          >
            {/* Alert Error Global */}
            {error && (
              <div className="flex items-start gap-3 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm animate-in fade-in slide-in-from-top-2 duration-200">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span className="leading-snug">{error}</span>
              </div>
            )}

            {/* Input Usuario */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="login-input"
                  className="text-xs font-semibold uppercase tracking-wider text-slate-700"
                >
                  Usuario Institucional
                </label>
              </div>

              <div
                className={`flex items-center rounded-xl bg-white border overflow-hidden transition-all duration-200 ${
                  errors.login
                    ? "border-red-400 focus-within:border-red-500 focus-within:ring-4 focus-within:ring-red-500/10"
                    : "border-slate-300 hover:border-slate-400 focus-within:border-sky-500 focus-within:ring-4 focus-within:ring-sky-500/10"
                }`}
              >
                <div className="pl-3.5 text-slate-500 pointer-events-none shrink-0">
                  <User className="w-4 h-4" />
                </div>

                <input
                  id="login-input"
                  type="text"
                  autoComplete="username"
                  placeholder="ej. jmedina"
                  aria-invalid={!!errors.login}
                  aria-describedby={errors.login ? "login-error" : undefined}
                  {...register("login", {
                    onChange: (e) => {
                      clearError();
                      const val = e.target.value;
                      if (/@mercal\.gob\.ve/i.test(val)) {
                        setValue(
                          "login",
                          val
                            .replace(/@mercal\.gob\.ve.*/i, "")
                            .trim()
                            .toLowerCase(),
                          { shouldValidate: true },
                        );
                      }
                    },
                  })}
                  className="flex-1 min-w-0 px-3 py-3.5 bg-white text-slate-900 placeholder:text-slate-400 text-sm font-medium focus:outline-none [&:-webkit-autofill]:shadow-[inset_0_0_0_1000px_#ffffff] [&:-webkit-autofill]:[-webkit-text-fill-color:#0f172a] [&:-webkit-autofill]:caret-slate-900"
                />

                <span className="px-3.5 py-3.5 bg-sky-50/90 border-l border-slate-200 text-sky-700 text-sm font-semibold select-none shrink-0">
                  @mercal.gob.ve
                </span>
              </div>

              {errors.login && (
                <p
                  id="login-error"
                  className="text-red-400 text-xs font-medium pl-1 flex items-center gap-1.5 animate-in fade-in duration-150"
                >
                  {errors.login.message}
                </p>
              )}
            </div>

            {/* Input Password */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="password-input"
                  className="text-xs font-semibold uppercase tracking-wider text-slate-600"
                >
                  Contraseña
                </label>
              </div>

              <div className="relative group">
                <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-sky-600 transition-colors duration-200 pointer-events-none">
                  <Lock className="w-4 h-4" />
                </div>

                <input
                  id="password-input"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="••••••••••••"
                  aria-invalid={!!errors.password}
                  aria-describedby={
                    errors.password ? "password-error" : undefined
                  }
                  {...register("password", {
                    onChange: () => clearError(),
                  })}
                  className={`w-full pl-10 pr-12 py-3.5 rounded-xl bg-white border text-slate-900 placeholder:text-slate-400 text-sm font-medium transition-all duration-200 focus:outline-none [&:-webkit-autofill]:shadow-[inset_0_0_0_1000px_#ffffff] [&:-webkit-autofill]:[-webkit-text-fill-color:#0f172a] [&:-webkit-autofill]:caret-slate-900 ${
                    errors.password
                      ? "border-red-400 focus:border-red-500 focus:ring-4 focus:ring-red-500/10"
                      : "border-slate-300 hover:border-slate-400 focus:border-sky-500 focus:ring-4 focus:ring-sky-500/10"
                  }`}
                />

                <button
                  type="button"
                  id="toggle-password-btn"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={
                    showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                  }
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 focus:text-sky-600 transition-colors rounded-lg focus:outline-none"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>

              {errors.password && (
                <p
                  id="password-error"
                  className="text-red-400 text-xs font-medium pl-1 flex items-center gap-1.5 animate-in fade-in duration-150"
                >
                  {errors.password.message}
                </p>
              )}
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              id="login-submit-btn"
              disabled={isLoading}
              className="w-full py-3.5 px-4 rounded-xl bg-linear-to-r from-blue-600 via-blue-500 to-cyan-500 text-white font-medium text-sm hover:brightness-110 active:scale-[0.98] transition-all duration-200 shadow-lg shadow-blue-500/25 disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 focus:outline-none focus:ring-4 focus:ring-cyan-500/20"
            >
              {isLoading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Autenticando...
                </span>
              ) : (
                "Acceder al Sistema"
              )}
            </button>
          </form>

          {/* Badge Informativo */}
          <div className="mt-8 p-3.5 rounded-xl bg-sky-50/80 border border-sky-100">
            <p className="text-slate-600 text-xs text-center leading-relaxed">
              🔒 Ingresa solo tu usuario; el dominio{" "}
              <span className="text-sky-700 font-semibold">@mercal.gob.ve</span>{" "}
              se agrega automáticamente.
            </p>
          </div>

          {/* Footer */}
          <p className="text-center text-slate-500 text-xs mt-8">
            © 2026 Mercal C.A. — Todos los derechos reservados
          </p>
        </div>
      </div>
    </div>
  );
}
