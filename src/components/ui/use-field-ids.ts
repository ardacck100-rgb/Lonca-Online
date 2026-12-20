"use client";
import { useId } from "react";

/**
 * Form alanları için sayfa genelinde benzersiz id üretir. Cache Components önceki sayfaları
 * gizli olarak DOM'da tuttuğundan sabit id'ler ("name", "email") sayfalar arasında çakışır.
 */
export function useFieldIds() {
  const prefix = useId();
  return (name: string) => `${prefix}${name}`;
}
