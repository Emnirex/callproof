import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StrKey } from "@stellar/stellar-sdk";
import CallerProfile from "@/components/CallerProfile";

export async function generateMetadata({ params }: { params: Promise<{ address: string }> }): Promise<Metadata> {
  const { address } = await params;
  return { title: `${address.slice(0, 4)}…${address.slice(-4)} · CallProof record` };
}

export default async function CallerPage({ params }: { params: Promise<{ address: string }> }) {
  const { address } = await params;
  if (!StrKey.isValidEd25519PublicKey(address) && !StrKey.isValidContract(address)) notFound();
  return <CallerProfile address={address} />;
}
