
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";

export default function AdminPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  const [ads, setAds] = useState([]);
  const [listings, setListings] = useState([]);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [updatingId, setUpdatingId] = useState(null);
  const [verifyingId, setVerifyingId] = useState(null);
  const [paymentReferences, setPaymentReferences] = useState({});

  const [updatingListingId, setUpdatingListingId] = useState(null);
  const [deletingListingId, setDeletingListingId] = useState(null);
  const [proofLoading, setProofLoading] = useState(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  useEffect(() => {
    checkAdmin();
  }, []);

  // Check whether the logged-in user is an administrator.
  async function checkAdmin() {
    setLoading(true);
    setError("");

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        router.replace("/login");
        return;
      }

      const { data: admin, error: adminError } = await supabase
        .from("admin_users")
        .select("user_id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (adminError) {
        throw adminError;
      }

      if (!admin) {
        setIsAdmin(false);
        setLoading(false);
        return;
      }

      setIsAdmin(true);

      await Promise.all([loadAds(), loadListings()]);
    } catch (err) {
      console.error("Admin check error:", err);
      setError(err.message || "Unable to verify administrator access.");
    } finally {
      setLoading(false);
    }
  }

  // Load featured advertisements.
  async function loadAds() {
    const { data, error: adsError } = await supabase
      .from("featured_ads")
      .select(`
        id,
        listing_id,
        start_at,
        expires_at,
        status,
        amount,
        payment_status,
        payment_proof_path,
        payment_reference,
        payment_verified_at,
        payment_verified_by,
        created_at,
        listings (
          id,
          title,
          price,
          currency,
          city
        )
      `)
      .order("created_at", { ascending: false });

    if (adsError) {
      console.error("Load ads error:", adsError);
      throw adsError;
    }

    setAds(data || []);
  }

  // Load products and their seller names.
  async function loadListings() {
    const { data, error: listingsError } = await supabase
      .from("listings")
      .select(`
        id,
        seller_id,
        title,
        description,
        price,
        currency,
        city,
        status,
        created_at
      `)
      .order("created_at", { ascending: false });

    if (listingsError) {
      console.error("Load listings error:", listingsError);
      throw listingsError;
    }

    const sellerIds = [
      ...new Set((data || []).map((item) => item.seller_id).filter(Boolean)),
    ];

    let profiles = [];

    if (sellerIds.length > 0) {
      const { data: profileData, error: profilesError } = await supabase
        .from("profiles")
        .select("id, display_name")
        .in("id", sellerIds);

      if (profilesError) {
        console.error("Load profiles error:", profilesError);
      } else {
        profiles = profileData || [];
      }
    }

    const sellerMap = {};

    profiles.forEach((profile) => {
      sellerMap[profile.id] = profile.display_name;
    });

    const listingsWithSeller = (data || []).map((listing) => ({
      ...listing,
      seller_name: sellerMap[listing.seller_id] || "Unknown Seller",
    }));

    setListings(listingsWithSeller);
  }

  // Refresh dashboard information.
  async function refreshDashboard() {
    setError("");
    setMessage("");

    try {
      await Promise.all([loadAds(), loadListings()]);
      setMessage("Dashboard refreshed successfully.");
    } catch (err) {
      console.error("Refresh error:", err);
      setError(err.message || "Unable to refresh dashboard.");
    }
  }

  // Approve or reject a pending product.
  async function updateListingStatus(listingId, newStatus) {
    const action = newStatus === "active" ? "approve" : "reject";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} this product?`
    );

    if (!confirmed) return;

    setUpdatingListingId(listingId);
    setError("");
    setMessage("");

    try {
      const { data, error: updateError } = await supabase
        .from("listings")
        .update({ status: newStatus })
        .eq("id", listingId)
        .select("id")
        .maybeSingle();

      if (updateError) {
        throw updateError;
      }

      if (!data) {
        throw new Error(
          "The product was not updated. Check administrator permissions."
        );
      }

      setMessage(
        newStatus === "active"
          ? "Product approved successfully."
          : "Product rejected successfully."
      );

      await loadListings();
    } catch (err) {
      console.error("Update listing error:", err);
      setError(err.message || "Unable to update product.");
    } finally {
      setUpdatingListingId(null);
    }
  }

  // Restore a rejected product.
  async function restoreProduct(listingId) {
    const confirmed = window.confirm(
      "Are you sure you want to restore this product?"
    );

    if (!confirmed) return;

    setUpdatingListingId(listingId);
    setError("");
    setMessage("");

    try {
      const { data, error: updateError } = await supabase
        .from("listings")
        .update({ status: "active" })
        .eq("id", listingId)
        .select("id")
        .maybeSingle();

      if (updateError) {
        throw updateError;
      }

      if (!data) {
        throw new Error("The product could not be restored.");
      }

      setMessage("Product restored successfully.");
      await loadListings();
    } catch (err) {
      console.error("Restore product error:", err);
      setError(err.message || "Unable to restore product.");
    } finally {
      setUpdatingListingId(null);
    }
  }

  // Delete a product.
  async function deleteProduct(listingId) {
    const confirmed = window.confirm(
      "Are you sure you want to permanently delete this product? This action cannot be undone."
    );

    if (!confirmed) return;

    setDeletingListingId(listingId);
    setError("");
    setMessage("");

    try {
      const { error: deleteError } = await supabase
        .from("listings")
        .delete()
        .eq("id", listingId);

      if (deleteError) {
        throw deleteError;
      }

      setMessage("Product deleted successfully.");
      await loadListings();
      await loadAds();
    } catch (err) {
      console.error("Delete product error:", err);
      setError(err.message || "Unable to delete product.");
    } finally {
      setDeletingListingId(null);
    }
  }

  // Open a seller's uploaded payment proof.
  async function viewPaymentProof(ad) {
    if (!ad.payment_proof_path) {
      setError("No payment proof was uploaded for this advertisement.");
      return;
    }

    setProofLoading(ad.id);
    setError("");
    setMessage("");

    try {
      const { data, error: signedUrlError } = await supabase.storage
        .from("featured-payment-proofs")
        .createSignedUrl(ad.payment_proof_path, 60);

      if (signedUrlError) {
        throw signedUrlError;
      }

      if (!data?.signedUrl) {
        throw new Error("Unable to generate payment proof link.");
      }

      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      console.error("Payment proof error:", err);
      setError(err.message || "Unable to open payment proof.");
    } finally {
      setProofLoading(null);
    }
  }

  // Verify payment using the secure Supabase database function.
  async function verifyPayment(adId) {
    const reference = (paymentReferences[adId] || "").trim();

    if (!reference) {
      setError("Enter the bank transaction reference number first.");
      return;
    }

    const ad = ads.find((item) => item.id === adId);

    if (!ad?.payment_proof_path) {
      setError("Payment proof is required before verification.");
      return;
    }

    const confirmed = window.confirm(
      "Have you checked the actual bank transaction and confirmed that this payment was received?"
    );

    if (!confirmed) return;

    setVerifyingId(adId);
    setError("");
    setMessage("");

    try {
      const { error: verifyError } = await supabase.rpc(
        "verify_featured_ad_payment",
        {
          p_ad_id: adId,
          p_payment_reference: reference,
        }
      );

      if (verifyError) {
        throw verifyError;
      }

      setMessage("Payment verified successfully.");

      await loadAds();

      setPaymentReferences((previous) => ({
        ...previous,
        [adId]: reference,
      }));
    } catch (err) {
      console.error("Payment verification error:", err);
      setError(err.message || "Unable to verify payment.");
    } finally {
      setVerifyingId(null);
    }
  }

  // Approve or reject a featured advertisement.
  // Approval does NOT automatically mark payment as paid.
  async function updateStatus(adId, newStatus) {
    const ad = ads.find((item) => item.id === adId);

    if (!ad) {
      setError("Advertisement not found.");
      return;
    }

    if (newStatus === "approved") {
      if (
        ad.payment_status !== "paid" ||
        !ad.payment_verified_at ||
        !ad.payment_verified_by
      ) {
        setError(
          "Verify the payment successfully before approving this advertisement."
        );
        return;
      }
    }

    const action = newStatus === "approved" ? "approve" : "reject";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} this advertisement?`
    );

    if (!confirmed) return;

    setUpdatingId(adId);
    setError("");
    setMessage("");

    try {
      // Only update advertisement status.
      // Payment is verified separately using verifyPayment().
      const { data, error: updateError } = await supabase
        .from("featured_ads")
        .update({ status: newStatus })
        .eq("id", adId)
        .eq("status", "pending")
        .select("id")
        .maybeSingle();

      if (updateError) {
        throw updateError;
      }

      if (!data) {
        throw new Error(
          "The advertisement was not updated. Check its current status and administrator permissions."
        );
      }

      setMessage(
        newStatus === "approved"
          ? "Advertisement approved successfully."
          : "Advertisement rejected successfully."
      );

      await loadAds();
    } catch (err) {
      console.error("Update advertisement error:", err);
      setError(err.message || "Unable to update advertisement.");
    } finally {
      setUpdatingId(null);
    }
  }

  // Loading screen.
  if (loading) {
    return (
      <main style={styles.container}>
        <h2>Loading Admin Dashboard...</h2>
      </main>
    );
  }

  // Access denied screen.
  if (!isAdmin) {
    return (
      <main style={styles.container}>
        <h2>Access Denied</h2>

        <p>
          You do not have administrator permission to access this page.
        </p>

        <button
          style={styles.backButton}
          onClick={() => router.push("/")}
        >
          Back to Home
        </button>
      </main>
    );
  }

  // Product statistics.
  const totalListings = listings.length;

  const pendingListings = listings.filter(
    (item) => item.status === "pending"
  );

  const activeListings = listings.filter(
    (item) => item.status === "active"
  );

  const rejectedListings = listings.filter(
    (item) => item.status === "rejected"
  );

  const draftListings = listings.filter(
    (item) => item.status === "draft"
  );

  // Advertisement statistics.
  const now = new Date();

  const pendingAds = ads.filter(
    (ad) => ad.status === "pending"
  );

  const approvedAds = ads.filter(
    (ad) => ad.status === "approved"
  );

  const rejectedAds = ads.filter(
    (ad) => ad.status === "rejected"
  );

  const expiredAds = ads.filter(
    (ad) =>
      ad.status === "expired" ||
      (ad.status === "approved" &&
        ad.expires_at &&
        new Date(ad.expires_at) <= now)
  );

  const totalAds = ads.length;

  // Payment statistics.
  const totalPaid = ads
    .filter((ad) => ad.payment_status === "paid")
    .reduce((sum, ad) => sum + Number(ad.amount || 0), 0);

  const pendingPayments = ads
    .filter((ad) => ad.payment_status === "pending")
    .reduce((sum, ad) => sum + Number(ad.amount || 0), 0);

  const paidAdsCount = ads.filter(
    (ad) => ad.payment_status === "paid"
  ).length;

  // Product search and status filtering.
  const filteredListings = listings.filter((listing) => {
    const search = searchTerm.toLowerCase();

    const matchesSearch =
      (listing.title || "").toLowerCase().includes(search) ||
      (listing.seller_name || "").toLowerCase().includes(search) ||
      (listing.city || "").toLowerCase().includes(search) ||
      (listing.status || "").toLowerCase().includes(search);

    const matchesStatus =
      statusFilter === "all" || listing.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  return (
    <main style={styles.container}>
      <div style={styles.headingRow}>
        <div>
          <h1>Admin Dashboard</h1>
          <p style={styles.subtitle}>
            Manage products, advertisements, and payments.
          </p>
        </div>

        <div style={styles.actions}>
          <button
            style={styles.backButton}
            onClick={() => router.push("/")}
          >
            Back to Home
          </button>

          <button
            style={styles.refreshButton}
            onClick={refreshDashboard}
          >
            Refresh Dashboard
          </button>
        </div>
      </div>

      {message && (
        <p style={styles.success}>
          {message}
        </p>
      )}

      {error && (
        <p style={styles.error}>
          {error}
        </p>
      )}

      {/* PRODUCT STATISTICS */}
      <h2 style={styles.sectionTitle}>Product Statistics</h2>

      <div style={styles.stats}>
        <div style={styles.statCard}>
          <h3>{totalListings}</h3>
          <p>Total Listings</p>
        </div>

        <div style={styles.pendingCard}>
          <h3>{pendingListings.length}</h3>
          <p>Pending</p>
        </div>

        <div style={styles.statCard}>
          <h3>{activeListings.length}</h3>
          <p>Active</p>
        </div>

        <div style={styles.statCard}>
          <h3>{rejectedListings.length}</h3>
          <p>Rejected</p>
        </div>

        <div style={styles.statCard}>
          <h3>{draftListings.length}</h3>
          <p>Drafts</p>
        </div>
      </div>

      {/* PENDING PRODUCT LISTINGS */}
      <h2 style={styles.sectionTitle}>
        Pending Product Listings
      </h2>

      {pendingListings.length === 0 ? (
        <p>No pending products.</p>
      ) : (
        pendingListings.map((listing) => (
          <div key={listing.id} style={styles.productCard}>
            <h3>{listing.title || "Untitled Product"}</h3>

            <p>
              <strong>Price:</strong>{" "}
              {listing.price ?? "N/A"}{" "}
              {listing.currency || "ETB"}
            </p>

            <p>
              <strong>City:</strong>{" "}
              {listing.city || "N/A"}
            </p>

            <p>
              <strong>Seller:</strong>{" "}
              {listing.seller_name}
            </p>

            <p>
              <strong>Seller ID:</strong>{" "}
              {listing.seller_id || "N/A"}
            </p>

            <p>
              <strong>Description:</strong>{" "}
              {listing.description || "No description"}
            </p>

            <p>
              <strong>Request Date:</strong>{" "}
              {listing.created_at
                ? new Date(listing.created_at).toLocaleString()
                : "N/A"}
            </p>

            <p>
              <strong>Status:</strong>{" "}
              <span style={styles.status}>
                {listing.status}
              </span>
            </p>

            <div style={styles.actions}>
              <button
                style={styles.approveButton}
                disabled={updatingListingId === listing.id}
                onClick={() =>
                  updateListingStatus(listing.id, "active")
                }
              >
                {updatingListingId === listing.id
                  ? "Updating..."
                  : "Approve Product"}
              </button>

              <button
                style={styles.rejectButton}
                disabled={updatingListingId === listing.id}
                onClick={() =>
                  updateListingStatus(listing.id, "rejected")
                }
              >
                Reject Product
              </button>
            </div>
          </div>
        ))
      )}

      {/* ALL PRODUCT MANAGEMENT */}
      <h2 style={styles.sectionTitle}>
        All Product Management
      </h2>

      <div style={styles.filterContainer}>
        <input
          type="text"
          placeholder="Search by product, seller, or city..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          style={styles.searchInput}
        />

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          style={styles.filterSelect}
        >
          <option value="all">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="active">Active</option>
          <option value="rejected">Rejected</option>
          <option value="draft">Draft</option>
          <option value="expired">Expired</option>
        </select>
      </div>

      <p>
        Showing {filteredListings.length} of {totalListings} products.
      </p>

      {filteredListings.length === 0 ? (
        <p>No products found.</p>
      ) : (
        filteredListings.map((listing) => (
          <div key={listing.id} style={styles.productCard}>
            <h3>{listing.title || "Untitled Product"}</h3>

            <p>
              <strong>Price:</strong>{" "}
              {listing.price ?? "N/A"}{" "}
              {listing.currency || "ETB"}
            </p>

            <p>
              <strong>City:</strong>{" "}
              {listing.city || "N/A"}
            </p>

            <p>
              <strong>Seller:</strong>{" "}
              {listing.seller_name}
            </p>

            <p>
              <strong>Description:</strong>{" "}
              {listing.description || "No description"}
            </p>

            <p>
              <strong>Status:</strong>{" "}
              <span style={styles.status}>
                {listing.status}
              </span>
            </p>

            <p>
              <strong>Created:</strong>{" "}
              {listing.created_at
                ? new Date(listing.created_at).toLocaleString()
                : "N/A"}
            </p>

            <div style={styles.actions}>
              {listing.status === "pending" && (
                <>
                  <button
                    style={styles.approveButton}
                    disabled={updatingListingId === listing.id}
                    onClick={() =>
          
  updateListingStatus(listing.id, "active")
}
                  >
                    Approve
                  </button>

                  <button
                    style={styles.rejectButton}
                    disabled={updatingListingId === listing.id}
                    onClick={() =>
                      updateListingStatus(listing.id, "rejected")
                    }
                  >
                    Reject
                  </button>
                </>
              )}

              {listing.status === "rejected" && (
                <button
                  style={styles.approveButton}
                  disabled={updatingListingId === listing.id}
                  onClick={() => restoreProduct(listing.id)}
                >
                  Restore Product
                </button>
              )}

              <button
                style={styles.deleteButton}
                disabled={deletingListingId === listing.id}
                onClick={() => deleteProduct(listing.id)}
              >
                {deletingListingId === listing.id
                  ? "Deleting..."
                  : "Delete Product"}
              </button>
            </div>
          </div>
        ))
      )}

      {/* ADVERTISEMENT STATISTICS */}
      <h2 style={styles.sectionTitle}>
        Advertisement Statistics
      </h2>

      <div style={styles.stats}>
        <div style={styles.statCard}>
          <h3>{totalAds}</h3>
          <p>Total Advertisements</p>
        </div>

        <div style={styles.pendingCard}>
          <h3>{pendingAds.length}</h3>
          <p>Pending</p>
        </div>

        <div style={styles.statCard}>
          <h3>{approvedAds.length}</h3>
          <p>Approved</p>
        </div>

        <div style={styles.statCard}>
          <h3>{rejectedAds.length}</h3>
          <p>Rejected</p>
        </div>

        <div style={styles.statCard}>
          <h3>{expiredAds.length}</h3>
          <p>Expired</p>
        </div>
      </div>

      {/* PAYMENT SUMMARY */}
      <h2 style={styles.sectionTitle}>
        Payment Summary
      </h2>

      <div style={styles.paymentStats}>
        <div style={styles.revenueCard}>
          <h3>{totalPaid.toLocaleString()} ETB</h3>
          <p>Total Paid Advertisement Fees</p>
        </div>

        <div style={styles.pendingCard}>
          <h3>{pendingPayments.toLocaleString()} ETB</h3>
          <p>Pending Payments</p>
        </div>

        <div style={styles.statCard}>
          <h3>{paidAdsCount}</h3>
          <p>Paid Advertisements</p>
        </div>
      </div>

      {/* FEATURED ADVERTISEMENTS */}
      <h2 style={styles.sectionTitle}>
        Featured Advertisements
      </h2>

      {ads.length === 0 ? (
        <p>No Featured Ads found.</p>
      ) : (
        ads.map((ad) => (
          <div key={ad.id} style={styles.adCard}>
            <h3>
              {ad.listings?.title || "Listing unavailable"}
            </h3>

            <p>
              <strong>Price:</strong>{" "}
              {ad.listings?.price ?? "N/A"}{" "}
              <strong>Currency:</strong>{" "}
              {ad.listings?.currency ?? "ETB"}
            </p>

            <p>
              <strong>City:</strong>{" "}
              {ad.listings?.city || "N/A"}
            </p>

            <p>
              <strong>Advertisement Fee:</strong>{" "}
              {ad.amount ?? 0} ETB
            </p>

            <p>
              <strong>Payment Status:</strong>{" "}
              <span style={styles.status}>
                {ad.payment_status || "N/A"}
              </span>
            </p>

            <p>
              <strong>Advertisement Status:</strong>{" "}
              <span style={styles.status}>
                {ad.status || "N/A"}
              </span>
            </p>

            <p>
              <strong>Promotion Starts:</strong>{" "}
              {ad.start_at
                ? new Date(ad.start_at).toLocaleString()
                : "N/A"}
            </p>

            <p>
              <strong>Promotion Expires:</strong>{" "}
              {ad.expires_at
                ? new Date(ad.expires_at).toLocaleString()
                : "N/A"}
            </p>

            <p>
              <strong>Request Date:</strong>{" "}
              {ad.created_at
                ? new Date(ad.created_at).toLocaleString()
                : "N/A"}
            </p>

            <p>
              <strong>Bank Transaction Reference:</strong>{" "}
              {ad.payment_reference || "Not recorded"}
            </p>

            <p>
              <strong>Payment Verified At:</strong>{" "}
              {ad.payment_verified_at
                ? new Date(ad.payment_verified_at).toLocaleString()
                : "Not verified"}
            </p>

            <p>
              <strong>Verified By Admin ID:</strong>{" "}
              {ad.payment_verified_by || "Not verified"}
            </p>

            <div style={styles.actions}>
              <button
                style={styles.refreshButton}
                disabled={proofLoading === ad.id}
                onClick={() => viewPaymentProof(ad)}
              >
                {proofLoading === ad.id
                  ? "Opening..."
                  : "View Payment Proof"}
              </button>
            </div>

            {/* PAYMENT VERIFICATION */}
            {ad.status === "pending" &&
              ad.payment_status !== "paid" && (
                <div style={styles.verificationBox}>
                  <h4>Payment Verification</h4>

                  {ad.payment_proof_path ? (
                    <>
                      <p>
                        Check the uploaded receipt and confirm
                        the actual bank transaction before
                        verifying this payment.
                      </p>

                      <label style={styles.inputLabel}>
                        Bank Transaction Reference Number
                      </label>

                      <input
                        type="text"
                        placeholder="Enter bank transaction reference"
                        value={paymentReferences[ad.id] || ""}
                        onChange={(e) =>
                          setPaymentReferences((previous) => ({
                            ...previous,
                            [ad.id]: e.target.value,
                          }))
                        }
                        style={styles.referenceInput}
                      />

                      <button
                        style={styles.verifyButton}
                        disabled={
                          verifyingId === ad.id ||
                          !paymentReferences[ad.id]?.trim()
                        }
                        onClick={() => verifyPayment(ad.id)}
                      >
                        {verifyingId === ad.id
                          ? "Verifying Payment..."
                          : "Verify Payment"}
                      </button>
                    </>
                  ) : (
                    <p style={styles.warning}>
                      No payment proof uploaded. Payment
                      verification is unavailable.
                    </p>
                  )}
                </div>
              )}

            {/* APPROVAL AND REJECTION */}
            {ad.status === "pending" && (
              <div style={styles.actions}>
                <button
                  style={
                    ad.payment_status === "paid" &&
                    ad.payment_verified_at &&
                    ad.payment_verified_by
                      ? styles.approveButton
                      : styles.disabledButton
                  }
                  disabled={
                    updatingId === ad.id ||
                    ad.payment_status !== "paid" ||
                    !ad.payment_verified_at ||
                    !ad.payment_verified_by
                  }
                  onClick={() => updateStatus(ad.id, "approved")}
                >
                  {updatingId === ad.id
                    ? "Updating..."
                    : ad.payment_status === "paid" &&
                        ad.payment_verified_at &&
                        ad.payment_verified_by
                      ? "Approve Advertisement"
                      : "Verify Payment Before Approval"}
                </button>

                <button
                  style={styles.rejectButton}
                  disabled={updatingId === ad.id}
                  onClick={() => updateStatus(ad.id, "rejected")}
                >
                  Reject Advertisement
                </button>
              </div>
            )}
          </div>
        ))
      )}
    </main>
  );
}

const styles = {
  container: {
    maxWidth: "1100px",
    margin: "0 auto",
    padding: "20px",
    fontFamily: "Arial, sans-serif",
  },

  subtitle: {
    color: "#666",
    marginBottom: "20px",
  },

  sectionTitle: {
    marginTop: "35px",
    marginBottom: "15px",
  },

  stats: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
    gap: "12px",
    marginBottom: "25px",
  },

  paymentStats: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: "12px",
    marginBottom: "25px",
  },

  statCard: {
    background: "#f1f5f9",
    padding: "18px",
    borderRadius: "10px",
    textAlign: "center",
  },

  pendingCard: {
    background: "#fff3cd",
    padding: "18px",
    borderRadius: "10px",
    textAlign: "center",
  },

  revenueCard: {
    background: "#dcfce7",
    padding: "18px",
    borderRadius: "10px",
    textAlign: "center",
  },

  productCard: {
    border: "1px solid #ddd",
    padding: "18px",
    borderRadius: "10px",
    marginBottom: "15px",
    background: "#fff",
  },

  adCard: {
    border: "1px solid #ddd",
    padding: "18px",
    borderRadius: "10px",
    marginBottom: "15px",
    background: "#fff",
  },

  headingRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "10px",
    marginTop: "30px",
    marginBottom: "15px",
  },

  actions: {
    display: "flex",
    flexWrap: "wrap",
    gap: "10px",
    marginTop: "15px",
  },

  backButton: {
    background: "#334155",
    color: "#fff",
    padding: "10px 16px",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
  },

  refreshButton: {
    background: "#2563eb",
    color: "#fff",
    padding: "10px 14px",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
  },

  approveButton: {
    background: "#16a34a",
    color: "#fff",
    padding: "10px 14px",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
  },

  verifyButton: {
    background: "#0f766e",
    color: "#fff",
    padding: "12px 16px",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
    marginTop: "12px",
    width: "100%",
  },

  disabledButton: {
    background: "#94a3b8",
    color: "#fff",
    padding: "10px 14px",
    border: "none",
    borderRadius: "6px",
    cursor: "not-allowed",
  },

  rejectButton: {
    background: "#dc2626",
    color: "#fff",
    padding: "10px 14px",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
  },

  deleteButton: {
    background: "#7f1d1d",
    color: "#fff",
    padding: "10px 14px",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
  },

  status: {
    fontWeight: "bold",
    textTransform: "capitalize",
  },

  success: {
    background: "#dcfce7",
    color: "#166534",
    padding: "12px",
    borderRadius: "6px",
  },

  error: {
    background: "#fee2e2",
    color: "#991b1b",
    padding: "12px",
    borderRadius: "6px",
  },

  warning: {
    background: "#fff3cd",
    color: "#92400e",
    padding: "10px",
    borderRadius: "6px",
  },

  verificationBox: {
    background: "#f0fdfa",
    border: "1px solid #99f6e4",
    padding: "16px",
    borderRadius: "8px",
    marginTop: "18px",
  },

  inputLabel: {
    display: "block",
    fontWeight: "bold",
    marginTop: "12px",
    marginBottom: "8px",
  },

  referenceInput: {
    width: "100%",
    boxSizing: "border-box",
    padding: "12px",
    border: "1px solid #ccc",
    borderRadius: "6px",
    fontSize: "15px",
  },

  filterContainer: {
    display: "flex",
    flexWrap: "wrap",
    gap: "10px",
    marginBottom: "15px",
  },

  searchInput: {
    flex: "1",
    minWidth: "200px",
    padding: "11px",
    border: "1px solid #ccc",
    borderRadius: "6px",
  },

  filterSelect: {
    padding: "11px",
    border: "1px solid #ccc",
    borderRadius: "6px",
  },
};
