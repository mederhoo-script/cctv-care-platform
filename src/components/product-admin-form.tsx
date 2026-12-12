"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { createProduct, type ProductAdminState } from "@/app/admin/products/actions";

const initialProductAdminState: ProductAdminState = { status: "idle", message: "" };

type CategoryOption = { id: string; name: string };

export function ProductAdminForm({ categories }: { categories: CategoryOption[] }) {
  const [state, action, pending] = useActionState(createProduct, initialProductAdminState);
  const formRef = useRef<HTMLFormElement>(null);
  const [showSuccessToast, setShowSuccessToast] = useState(false);

  useEffect(() => {
    if (state.status !== "success") return;
    formRef.current?.reset();
    // This effect responds to the completed server action and synchronizes the success toast.\n    // eslint-disable-next-line react-hooks/set-state-in-effect\n    setShowSuccessToast(true);
    const timeout = window.setTimeout(() => setShowSuccessToast(false), 5000);
    return () => window.clearTimeout(timeout);
  }, [state.status, state.productName]);

  return (
    <form ref={formRef} className="formbox admin-product-form" action={action}>
      <span className="eyebrow">Catalogue management</span>
      <h2>Add a product</h2>
      {state.status === "error" && state.message && <p className="note" role="alert">{state.message}</p>}
      {showSuccessToast && (
        <div className="product-save-toast" role="status" aria-live="polite">
          <span className="product-save-toast-label">Add a product</span>
          <strong>Product saved successfully.</strong>
          {state.productName && <span className="product-save-toast-name">{state.productName}</span>}
        </div>
      )}
      <div className="field">
        <label htmlFor="product-name">Product name</label>
        <input id="product-name" name="name" minLength={2} maxLength={160} required />
      </div>
      <div className="field">
        <label htmlFor="product-slug">URL slug</label>
        <input id="product-slug" name="slug" placeholder="e.g. 4mp-ip-camera" pattern="[a-z0-9]+(-[a-z0-9]+)*" required />
      </div>
      <div className="field">
        <label htmlFor="product-brand">Brand <span className="note">(optional)</span></label>
        <input id="product-brand" name="brand" maxLength={120} />
      </div>
      <div className="field">
        <label htmlFor="product-category">Category</label>
        <select id="product-category" name="categoryId" defaultValue="">
          <option value="">Uncategorised</option>
          {categories.map((category) => <option value={category.id} key={category.id}>{category.name}</option>)}
        </select>
      </div>
      <div className="field">
        <label htmlFor="product-image">Product image <span className="note">JPG, PNG or WebP; max 3 MB · recommended 1000 × 1000 px square</span></label>
        <input id="product-image" name="image" type="file" accept="image/jpeg,image/png,image/webp" />
      </div>
      <div className="field">
        <label htmlFor="product-description">Description</label>
        <textarea id="product-description" name="description" rows={4} maxLength={5000} />
      </div>
      <div className="field"><label htmlFor="product-specifications">Technical specifications (JSON)</label><textarea id="product-specifications" name="specifications" rows={5} placeholder={'{"Resolution":"4MP","Lens":"2.8mm","Night vision":"30m"}'}/><small className="note">Enter a JSON object containing simple key/value pairs, for example <code>{'{"Resolution":"4MP","Lens":"2.8mm"}'}</code>. The values may be text or numbers.</small></div>
      <div className="field"><label htmlFor="product-features">Key features (one per line)</label><textarea id="product-features" name="features" rows={4} placeholder={"Colour night vision\nMotion detection\nMobile app viewing"}/></div>
      <div className="field"><label htmlFor="product-compatibility">Compatibility notes</label><textarea id="product-compatibility" name="compatibility_notes" rows={2}/></div>
      <div className="field"><label htmlFor="product-warranty">Warranty information</label><input id="product-warranty" name="warranty_text" maxLength={500}/></div>
      <div className="admin-form-row">
        <div className="field">
          <label htmlFor="product-price">Selling price (NGN)</label>
          <input id="product-price" name="price" type="number" min="0" step="0.01" placeholder="Leave blank for quote" />
        </div>
        <div className="field">
          <label htmlFor="product-compare-price">Old price / crossed-out price (optional)</label>
          <input id="product-compare-price" name="compare_at_price" type="number" min="0" step="0.01" placeholder="Must be higher than selling price" />
        </div>
        <div className="field">
          <label htmlFor="product-stock">Opening stock</label>
          <input id="product-stock" name="stock" type="number" min="0" step="1" defaultValue="0" required />
        </div>
      </div>
      <div className="field">
        <label htmlFor="product-status">Publishing status</label>
        <select id="product-status" name="status" defaultValue="draft">
          <option value="draft">Draft</option>
          <option value="active">Publish to catalogue</option>
        </select>
      </div>
      <button className="button" type="submit" disabled={pending}>
        {pending ? "Saving product…" : "Save product"}
      </button>
    </form>
  );
}
