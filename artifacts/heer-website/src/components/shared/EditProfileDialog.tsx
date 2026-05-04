import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";

interface EditProfileDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditProfileDialog({ open, onOpenChange }: EditProfileDialogProps) {
  const { profile, refreshProfile, user } = useAuth();
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [pincode, setPincode] = useState("");
  const [address, setAddress] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setName(profile?.name ?? "");
      setPhone(profile?.phone ?? "");
      setCity(profile?.city ?? "");
      setState(profile?.state ?? "");
      setPincode(profile?.pincode ?? "");
      setAddress(profile?.address ?? "");
    }
  }, [open, profile]);

  async function handleSave() {
    if (!user?.email) return;
    setSaving(true);

    const payload = {
      name: name.trim() || profile?.name || (user.email?.split("@")[0] ?? "Customer"),
      phone: phone.trim() || null,
      city: city.trim() || null,
      state: state.trim() || null,
      pincode: pincode.trim() || null,
      address: address.trim() || null,
    };

    let rawError: unknown = null;

    if (profile?.id) {
      // Existing customer — update by id.
      const res = await supabase
        .from("customers")
        .update(payload)
        .eq("id", profile.id);
      rawError = res.error;
    } else {
      // No customer row yet — try to create one for this signed-in email.
      // Always normalise the email to lowercase so the AuthContext's `ilike`
      // lookup matches deterministically.
      const res = await supabase
        .from("customers")
        .insert({
          ...payload,
          email: user.email.trim().toLowerCase(),
          category: "B2C",
          is_active: true,
        });
      rawError = res.error;
    }

    setSaving(false);

    if (rawError) {
      const error = rawError as { code?: string; message?: string };
      const isPermission =
        error.code === "42501" || // insufficient_privilege
        error.code === "PGRST301" || // RLS
        (error.message ?? "").toLowerCase().includes("policy");
      toast({
        title: isPermission ? "Backend setup required" : "Could not save",
        description: isPermission
          ? "Your account isn't allowed to update customer details yet. Please ask your admin to enable customer self-service in the database."
          : (error.message ?? "Something went wrong."),
        variant: "destructive",
      });
      return;
    }

    await refreshProfile();
    toast({ title: "Profile updated", description: "Your details have been saved." });
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" data-testid="dialog-edit-profile">
        <DialogHeader>
          <DialogTitle className="font-heading text-2xl text-heer-text">Edit Profile</DialogTitle>
          <DialogDescription className="font-body text-heer-muted">
            Update your contact and shipping details below.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="profile-name" className="font-accent text-heer-text">Full Name</Label>
            <Input
              id="profile-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              data-testid="input-edit-name"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="profile-phone" className="font-accent text-heer-text">Phone</Label>
              <Input
                id="profile-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="10-digit mobile"
                data-testid="input-edit-phone"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="profile-pincode" className="font-accent text-heer-text">Pincode</Label>
              <Input
                id="profile-pincode"
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                placeholder="400001"
                maxLength={6}
                data-testid="input-edit-pincode"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="profile-address" className="font-accent text-heer-text">Address</Label>
            <Textarea
              id="profile-address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Street address"
              rows={2}
              data-testid="input-edit-address"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="profile-city" className="font-accent text-heer-text">City</Label>
              <Input
                id="profile-city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Your city"
                data-testid="input-edit-city"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="profile-state" className="font-accent text-heer-text">State</Label>
              <Input
                id="profile-state"
                value={state}
                onChange={(e) => setState(e.target.value)}
                placeholder="Your state"
                data-testid="input-edit-state"
              />
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={saving}
            data-testid="button-cancel-edit"
          >
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving} data-testid="button-save-profile">
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                Saving...
              </>
            ) : (
              "Save Changes"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
