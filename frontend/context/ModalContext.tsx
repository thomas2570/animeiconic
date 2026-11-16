"use client";

import React, { createContext, useContext, useState, useCallback, useEffect } from "react";
import { AlertTriangle, CheckCircle, Info, Trash2, X, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export type ModalVariant = "danger" | "warning" | "info" | "success";

export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: ModalVariant;
}

export interface AlertOptions {
  title?: string;
  message: string;
  type?: ModalVariant;
  buttonText?: string;
}

interface ModalContextType {
  confirm: (options: ConfirmOptions | string) => Promise<boolean>;
  alert: (options: AlertOptions | string) => Promise<void>;
}

const ModalContext = createContext<ModalContextType | undefined>(undefined);

export function ModalProvider({ children }: { children: React.ReactNode }) {
  const [modalState, setModalState] = useState<{
    isOpen: boolean;
    isConfirm: boolean;
    title: string;
    message: string;
    confirmText: string;
    cancelText: string;
    variant: ModalVariant;
    resolve: ((value: any) => void) | null;
  }>({
    isOpen: false,
    isConfirm: false,
    title: "",
    message: "",
    confirmText: "Confirm",
    cancelText: "Cancel",
    variant: "info",
    resolve: null,
  });

  const confirm = useCallback((options: ConfirmOptions | string): Promise<boolean> => {
    return new Promise((resolve) => {
      let title = "Confirm Action";
      let message = "";
      let confirmText = "Confirm";
      let cancelText = "Cancel";
      let variant: ModalVariant = "warning";

      if (typeof options === "string") {
        message = options;
        if (/delete|clear|remove|prune/i.test(message)) {
          variant = "danger";
          confirmText = /clear/i.test(message) ? "Clear" : /delete/i.test(message) ? "Delete" : "Proceed";
          title = /history/i.test(message)
            ? "Clear Watch History"
            : /bookmark/i.test(message)
            ? "Remove Bookmarks"
            : "Are you sure?";
        }
      } else {
        message = options.message;
        title = options.title || (options.variant === "danger" ? "Are you sure?" : "Confirm Action");
        confirmText = options.confirmText || (options.variant === "danger" ? "Delete" : "Confirm");
        cancelText = options.cancelText || "Cancel";
        variant = options.variant || (/delete|clear|remove/i.test(message) ? "danger" : "warning");
      }

      setModalState({
        isOpen: true,
        isConfirm: true,
        title,
        message,
        confirmText,
        cancelText,
        variant,
        resolve,
      });
    });
  }, []);

  const alert = useCallback((options: AlertOptions | string): Promise<void> => {
    return new Promise((resolve) => {
      let title = "Notice";
      let message = "";
      let buttonText = "Got it";
      let variant: ModalVariant = "info";

      if (typeof options === "string") {
        message = options;
        if (message.startsWith("✅")) {
          variant = "success";
          title = "Success";
          message = message.replace(/^✅\s*/, "");
        } else if (/fail|error|invalid/i.test(message)) {
          variant = "danger";
          title = "Error";
        } else if (/success|complete/i.test(message)) {
          variant = "success";
          title = "Success";
        }
      } else {
        message = options.message;
        title = options.title || (options.type === "danger" ? "Error" : options.type === "success" ? "Success" : "Notice");
        buttonText = options.buttonText || "Got it";
        variant = options.type || "info";
      }

      setModalState({
        isOpen: true,
        isConfirm: false,
        title,
        message,
        confirmText: buttonText,
        cancelText: "",
        variant,
        resolve,
      });
    });
  }, []);

  const handleClose = (result: boolean) => {
    if (modalState.resolve) {
      modalState.resolve(result);
    }
    setModalState((prev) => ({ ...prev, isOpen: false, resolve: null }));
  };

  // Keyboard accessibility
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!modalState.isOpen) return;
      if (e.key === "Escape") {
        handleClose(false);
      } else if (e.key === "Enter" && !modalState.isConfirm) {
        handleClose(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [modalState.isOpen, modalState.isConfirm]);

  const getVariantStyles = (variant: ModalVariant) => {
    switch (variant) {
      case "danger":
        return {
          glow: "bg-red-500/20",
          iconBg: "bg-red-500/15 text-red-500 border border-red-500/30",
          Icon: /delete|clear/i.test(modalState.message) ? Trash2 : AlertTriangle,
          confirmBtn: "bg-red-600 hover:bg-red-500 text-white shadow-red-600/30",
        };
      case "warning":
        return {
          glow: "bg-amber-500/20",
          iconBg: "bg-amber-500/15 text-amber-400 border border-amber-500/30",
          Icon: AlertCircle,
          confirmBtn: "bg-amber-500 hover:bg-amber-400 text-black shadow-amber-500/30",
        };
      case "success":
        return {
          glow: "bg-[#00cc4c]/20",
          iconBg: "bg-[#00cc4c]/15 text-[#00cc4c] border border-[#00cc4c]/30",
          Icon: CheckCircle,
          confirmBtn: "bg-[#00cc4c] hover:bg-[#00e655] text-black shadow-[#00cc4c]/30",
        };
      case "info":
      default:
        return {
          glow: "bg-sky-500/20",
          iconBg: "bg-sky-500/15 text-sky-400 border border-sky-500/30",
          Icon: Info,
          confirmBtn: "bg-white hover:bg-gray-200 text-black shadow-white/20",
        };
    }
  };

  const currentStyles = getVariantStyles(modalState.variant);
  const CurrentIcon = currentStyles.Icon;

  return (
    <ModalContext.Provider value={{ confirm, alert }}>
      {children}

      {/* Modern Dialog Modal */}
      {modalState.isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          {/* Backdrop Blur Overlay */}
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-md transition-opacity duration-200"
            onClick={() => handleClose(false)}
          />

          {/* Modal Container */}
          <div
            role="dialog"
            aria-modal="true"
            className="relative w-full max-w-md bg-[#13151c] border border-white/10 rounded-2xl p-5 sm:p-6 shadow-2xl overflow-hidden z-10 animate-in fade-in zoom-in-95 duration-200"
          >
            {/* Top ambient glow */}
            <div
              className={cn(
                "absolute -top-16 left-1/2 -translate-x-1/2 w-48 h-24 rounded-full blur-3xl pointer-events-none",
                currentStyles.glow
              )}
            />

            {/* Header with Icon and Close Button */}
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <div className={cn("p-2.5 rounded-xl flex items-center justify-center shrink-0", currentStyles.iconBg)}>
                  <CurrentIcon size={20} />
                </div>
                <h3 className="text-base sm:text-lg font-black tracking-tight text-white uppercase">
                  {modalState.title}
                </h3>
              </div>
              <button
                onClick={() => handleClose(false)}
                className="text-gray-400 hover:text-white p-1 rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            {/* Message Body */}
            <div className="text-sm text-gray-300 leading-relaxed mb-6 whitespace-pre-line pl-0.5">
              {modalState.message}
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-2.5">
              {modalState.isConfirm && (
                <button
                  type="button"
                  onClick={() => handleClose(false)}
                  className="px-4 py-2.5 rounded-xl border border-white/10 text-gray-300 hover:text-white hover:bg-white/5 text-xs font-bold uppercase tracking-wider transition-all cursor-pointer"
                >
                  {modalState.cancelText}
                </button>
              )}
              <button
                type="button"
                autoFocus
                onClick={() => handleClose(true)}
                className={cn(
                  "px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider shadow-lg transition-all active:scale-95 cursor-pointer",
                  currentStyles.confirmBtn
                )}
              >
                {modalState.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </ModalContext.Provider>
  );
}

export function useModal() {
  const context = useContext(ModalContext);
  if (!context) {
    throw new Error("useModal must be used within a ModalProvider");
  }
  return context;
}
