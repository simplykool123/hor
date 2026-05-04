import { useState } from "react";
import { MessageCircle, CheckCircle } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface InquiryModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  productId?: string;
  productName?: string;
}

export function InquiryModal({ open, onOpenChange, productId, productName }: InquiryModalProps) {
  const { user, profile } = useAuth();
  const [name, setName] = useState(profile?.name ?? "");
  const [phone, setPhone] = useState(profile?.phone ?? "");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) {
      setError("Name and phone are required.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      await supabase.from("inquiry_leads").insert({
        name: name.trim(),
        phone: phone.trim(),
        email: user?.email ?? null,
        product_id: productId ?? null,
        product_name: productName ?? null,
        message: message.trim() || null,
        source: "website",
        status: "new",
      });

      setSubmitted(true);

      const whatsappText = `Hi! I'm interested in${productName ? ` "${productName}"` : " your products"}.\n\nName: ${name}\nPhone: ${phone}${message ? `\nMessage: ${message}` : ""}`;
      const whatsappMessage = encodeURIComponent(whatsappText);
      setTimeout(() => {
        window.open(`https://wa.me/918275267680?text=${whatsappMessage}`, "_blank");
      }, 800);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function handleClose(val: boolean) {
    onOpenChange(val);
    if (!val) {
      setTimeout(() => {
        setSubmitted(false);
        setName(profile?.name ?? "");
        setPhone(profile?.phone ?? "");
        setMessage("");
        setError("");
      }, 300);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md" data-testid="dialog-inquiry">
        {submitted ? (
          <div className="flex flex-col items-center py-6 text-center gap-4">
            <div className="w-14 h-14 bg-emerald-100 rounded-full flex items-center justify-center">
              <CheckCircle className="w-8 h-8 text-emerald-600" />
            </div>
            <DialogTitle>Inquiry Sent!</DialogTitle>
            <p className="font-body text-heer-muted text-sm">
              Thank you, {name}! We've received your inquiry and you'll be redirected to WhatsApp to connect with us directly.
            </p>
            <Button onClick={() => handleClose(false)} variant="outline" className="mt-2" data-testid="button-inquiry-close">
              Close
            </Button>
          </div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Send an Inquiry</DialogTitle>
              <DialogDescription>
                {productName ? `Interested in "${productName}"? ` : ""}Tell us how we can help you.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSubmit} className="space-y-4" data-testid="form-inquiry">
              <div className="space-y-1.5">
                <Label htmlFor="inquiry-name">Your Name *</Label>
                <Input
                  id="inquiry-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your full name"
                  data-testid="input-inquiry-name"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="inquiry-phone">Phone Number *</Label>
                <Input
                  id="inquiry-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 XXXXX XXXXX"
                  data-testid="input-inquiry-phone"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="inquiry-message">Message (optional)</Label>
                <Textarea
                  id="inquiry-message"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Any specific requirements or questions..."
                  data-testid="input-inquiry-message"
                  rows={3}
                />
              </div>

              {error && <p className="text-red-600 text-sm font-body" data-testid="text-inquiry-error">{error}</p>}

              <div className="flex gap-3 pt-2">
                <Button type="button" variant="outline" onClick={() => handleClose(false)} className="flex-1" data-testid="button-inquiry-cancel">
                  Cancel
                </Button>
                <Button type="submit" variant="whatsapp" disabled={loading} className="flex-1 gap-2" data-testid="button-inquiry-submit">
                  <MessageCircle className="w-4 h-4" />
                  {loading ? "Sending..." : "Send & WhatsApp"}
                </Button>
              </div>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
