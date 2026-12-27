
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

  const [updatingId, setUpdatingId] = useState("");
  const [updatingListingId, setUpdatingListingId] = useState("");
  const [proofLoading, setProofLoading] = useState("");

  useEffect(() => {
    checkAdmin();
  }, []);

  // CHECK ADMIN ACCESS

  async function checkAdmin() {
    setLoading(true);
    setError("");

    const { data: userData, error: userError } =
      await supabase.auth.getUser();

    if (userError || !userData?.user) {
      router.replace("/login");
      return;
    }

    const { data: adminRecord, error: adminError } =
      await supabase
        .from("admin_users")
        .select("user_id")
        .eq("user_id", userData.user.id)
        .maybeSingle();

    if (adminError || !adminRecord) {
      setIsAdmin(false);
      setLoading(false);
      return;
    }

    setIsAdmin(true);

    await Promise.all([
      loadAds(),
      loadListings(),
    ]);

    setLoading(false);
  }

  // LOAD FEATURED ADS

  async function loadAds() {
    const { data, error } = await supabase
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

    if (error) {
      setError("Featured Ads: " + error.message);
      setAds([]);
    } else {
      setAds(data || []);
    }
  }

  // LOAD PRODUCT LISTINGS AND SELLER NAMES

  async function loadListings() {
    const { data: listingData, error: listingError } =
      await supabase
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

    if (listingError) {
      setError("Product Listings: " + listingError.message);
      setListings([]);
      return;
    }

    const sellerIds = [
      ...new Set(
        (listingData || [])
          .map((item) => item.seller_id)
          .filter(Boolean)
      ),
    ];

    let profileMap = {};

    if (sellerIds.length > 0) {
      const { data: profileData, error: profileError } =
        await supabase
          .from("profiles")
          .select("id, display_name")
          .in("id", sellerIds);

      if (profileError) {
        setError(
          "Could not load seller names: " +
          profileError.message
        );
      } else {
        profileMap = Object.fromEntries(
          (profileData || []).map((profile) => [
            profile.id,
            profile.display_name,
          ])
        );
      }
    }

    const listingsWithSellerNames = (listingData || []).map(
      (item) => ({
        ...item,
        seller_name:
          profileMap[item.seller_id] || "Unknown",
      })
    );

    setListings(listingsWithSellerNames);
  }

  // APPROVE OR REJECT PRODUCT

  async function updateListingStatus(listingId, newStatus) {
    const action =
      newStatus === "active" ? "approve" : "reject";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} this product?`
    );

    if (!confirmed) return;

    setUpdatingListingId(listingId);
    setError("");
    setMessage("");

    const { data, error } = await supabase
      .from("listings")
      .update({ status: newStatus })
      .eq("id", listingId)
      .eq("status", "pending")
      .select("id")
      .maybeSingle();

    if (error) {
      setError("Product update failed: " + error.message);
    } else if (!data) {
      setError(
        "Product was not updated. It may no longer be pending."
      );

      await loadListings();
    } else {
      setMessage(
        newStatus === "active"
          ? "Product approved successfully and is now active."
          : "Product rejected successfully."
      );

      await loadListings();
    }

    setUpdatingListingId("");
  }

  // VIEW PAYMENT PROOF

  async function viewPaymentProof(ad) {
    if (!ad.payment_proof_path) {
      setError("No payment proof was uploaded for this request.");
      return;
    }

    setProofLoading(ad.id);
    setError("");

    const { data, error } = await supabase.storage
      .from("featured-payment-proofs")
      .createSignedUrl(ad.payment_proof_path, 60);

    if (error || !data?.signedUrl) {
      setError(
        "Could not open payment proof: " +
        (error?.message || "Signed URL unavailable.")
      );

      setProofLoading("");
      return;
    }

    window.open(
      data.signedUrl,
      "_blank",
      "noopener,noreferrer"
    );

    setProofLoading("");
  }

  // UPDATE FEATURED AD STATUS

  async function updateStatus(adId, newStatus) {
    const confirmed = window.confirm(
      `Are you sure you want to ${newStatus} this Featured Ad?`
    );

    if (!confirmed) return;

    setUpdatingId(adId);
    setError("");
    setMessage("");

    const updateData =
      newStatus === "approved"
        ? {
            status: "approved",
            payment_status: "paid",
          }
        : {
            status: "rejected",
          };

    const { error } = await supabase
      .from("featured_ads")
      .update(updateData)
      .eq("id", adId);

    if (error) {
      setError(error.message);
    } else {
      setMessage(
        newStatus === "approved"
          ? "Featured Ad approved and payment marked as paid."
          : "Featured Ad rejected successfully."
      );

      await loadAds();
    }

    setUpdatingId("");
  }

  // LOADING SCREEN

  if (loading) {
    return (
      <main style={styles.container}>
        <p>Loading Admin Dashboard...</p>
      </main>
    );
  }

  // ACCESS CONTROL

  if (!isAdmin) {
    return (
      <main style={styles.container}>
        <h1>Access Denied</h1>
        <p>Administrators only.</p>

        <button
          style={styles.backButton}
          onClick={() => router.push("/")}
        >
          Back to Home
        </button>
      </main>
    );
  }

  // ADVERTISEMENT STATISTICS

  const pendingCount = ads.filter(
    (ad) => ad.status === "pending"
  ).length;

  const approvedCount = ads.filter(
    (ad) => ad.status === "approved"
  ).length;

  const rejectedCount = ads.filter(
    (ad) => ad.status === "rejected"
  ).length;

  const expiredCount = ads.filter(
    (ad) => ad.status === "expired"
  ).length;

  // PAYMENT SUMMARY

  const paidAds = ads.filter(
    (ad) => ad.payment_status === "paid"
  );

  const totalRevenue = paidAds.reduce(
    (total, ad) => total + Number(ad.amount || 0),
    0
  );

  const paidAdsCount = paidAds.length;

  const pendingPaymentsCount = ads.filter(
    (ad) => ad.payment_status === "pending"
  ).length;

  // PRODUCT STATISTICS

  const pendingProducts = listings.filter(
    (item) => item.status === "pending"
  );

  const activeProducts = listings.filter(
    (item) => item.status === "active"
  );

  const rejectedProducts = listings.filter(
    (item) => item.status === "rejected"
  );

  const draftProducts = listings.filter(
    (item) => item.status === "draft"
  );

  return (
    <main style={styles.container}>
      <h1>Admin Dashboard</h1>

      <p style={styles.subtitle}>
        Manage products and Featured Ads on EthioMarket.
      </p>

      <button
        style={styles.backButton}
        onClick={() => router.push("/")}
      >
        ← Back to Home
      </button>

      {message && (
        <p style={styles.success}>{message}</p>
      )}

      {error && (
        <p style={styles.error}>{error}</p>
      )}

      {/* PRODUCT MODERATION */}

      <h2 style={styles.sectionTitle}>
        Product Statistics
      </h2>

      <div style={styles.stats}>
        <div style={styles.statCard}>
          <h2>{listings.length}</h2>
          <p>Total Products</p>
        </div>

        <div style={styles.pendingCard}>
          <h2>{pendingProducts.length}</h2>
          <p>Pending</p>
        </div>

        <div style={styles.statCard}>
          <h2>{activeProducts.length}</h2>
          <p>Active</p>
        </div>

        <div style={styles.statCard}>
          <h2>{rejectedProducts.length}</h2>
          <p>Rejected</p>
        </div>

        <div style={styles.statCard}>
          <h2>{draftProducts.length}</h2>
          <p>Drafts</p>
        </div>
      </div>

      <div style={styles.headingRow}>
        <h2>Pending Product Listings</h2>

        <button
          style={styles.refreshButton}
          onClick={loadListings}
        >
          Refresh Products
        </button>
      </div>

      {pendingProducts.length === 0 ? (
        <p>No pending products awaiting approval.</p>
      ) : (
        pendingProducts.map((item) => (
          <div key={item.id} style={styles.productCard}>
            <h3>{item.title || "Untitled Product"}</h3>

            <p>
              <strong>Price:</strong>{" "}
              {item.price ?? "N/A"}{" "}
              {item.currency || ""}
            </p>

            <p>
              <strong>City:</strong>{" "}
              {item.city || "N/A"}
            </p>

            <p>
              <strong>Seller:</strong>{" "}
              {item.seller_name || "Unknown"}
            </p>

            <p>
              <strong>Seller ID:</strong>{" "}
              {item.seller_id || "N/A"}
            </p>

            <p>
              <strong>Description:</strong>{" "}
              {item.description || "No description"}
            </p>

            <p>
              <strong>Submitted:</strong>{" "}
              {item.created_at
                ? new Date(item.created_at).toLocaleString()
                : "N/A"}
            </p>

            <p>
              <strong>Status:</strong>{" "}
              <span style={styles.status}>
                {item.status}
              </span>
            </p>

            <div style={styles.actions}>
              <button
                style={styles.approveButton}
                disabled={updatingListingId === item.id}
                onClick={() =>
                  updateListingStatus(item.id, "active")
                }
              >
                {updatingListingId === item.id
                  ? "Updating..."
                  : "Approve Product"}
              </button>

              <button
                style={styles.rejectButton}
                disabled={updatingListingId === item.id}
                onClick={() =>
                  updateListingStatus(item.id, "rejected")
                }
              >
                {updatingListingId === item.id
                  ? "Updating..."
                  : "Reject Product"}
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
          <h2>{ads.length}</h2>
          <p>Total Ads</p>
        </div>

        <div style={styles.statCard}>
          <h2>{pendingCount}</h2>
          <p>Pending</p>
        </div>

        <div style={styles.statCard}>
          <h2>{approvedCount}</h2>
          <p>Approved</p>
        </div>

        <div style={styles.statCard}>
          <h2>{rejectedCount}</h2>
          <p>Rejected</p>
        </div>

        <div style={styles.statCard}>
          <h2>{expiredCount}</h2>
          <p>Expired</p>
        </div>
      </div>

      {/* PAYMENT SUMMARY */}

      <h2 style={styles.sectionTitle}>
        Payment Summary
      </h2>

      <div style={styles.paymentStats}>
        <div style={styles.revenueCard}>
          <h2>
            {totalRevenue.toLocaleString()} ETB
          </h2>
          <p>Total Revenue Collected</p>
        </div>

        <div style={styles.statCard}>
          <h2>{paidAdsCount}</h2>
          <p>Paid Advertisements</p>
        </div>

        <div style={styles.statCard}>
          <h2>{pendingPaymentsCount}</h2>
          <p>Pending Payments</p>
        </div>

        <div style={styles.statCard}>
          <h2>{rejectedCount}</h2>
          <p>Rejected Advertisements</p>
        </div>
      </div>

      {/* FEATURED ADVERTISEMENTS */}

      <div style={styles.headingRow}>
        <h2>Featured Ads</h2>

        <button
          style={styles.refreshButton}
          onClick={loadAds}
        >
          Refresh Ads
        </button>
      </div>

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
              {ad.listings?.currency || ""}
            </p>

            <p>
              <strong>City:</strong>{" "}
              {ad.listings?.city || "N/A"}
            </p>

            <p>
              <strong>Featured Ad Amount:</strong>{" "}
              {ad.amount} ETB
            </p>

            <p>
              <strong>Payment Status:</strong>{" "}
              <span style={styles.status}>
                {ad.payment_status || "pending"}
              </span>
            </p>

            <p>
              <strong>Status:</strong>{" "}
              <span style={styles.status}>
                {ad.status}
              </span>
            </p>

            <p>
              <strong>Created:</strong>{" "}
              {ad.created_at
                ? new Date(ad.created_at).toLocaleString()
                : "N/A"}
            </p>

            <p>
              <strong>Starts:</strong>{" "}
              {ad.start_at
                ? new Date(ad.start_at).toLocaleString()
                : "N/A"}
            </p>

            <p>
              <strong>Expires:</strong>{" "}
              {ad.expires_at
                ? new Date(ad.expires_at).toLocaleString()
                : "N/A"}
            </p>

            <div style={styles.proofSection}>
              <strong>Payment Proof:</strong>

              {ad.payment_proof_path ? (
                <button
                  style={styles.proofButton}
                  disabled={proofLoading === ad.id}
                  onClick={() => viewPaymentProof(ad)}
                >
                  {proofLoading === ad.id
                    ? "Opening..."
                    : "View Payment Proof"}
                </button>
              ) : (
                <p style={styles.muted}>
                  No payment proof uploaded.
                </p>
              )}
            </div>

            {ad.status === "pending" && (
              <div style={styles.actions}>
                <button
                  style={styles.approveButton}
                  disabled={updatingId === ad.id}
                  onClick={() =>
                    updateStatus(ad.id, "approved")
                  }
                >
                  {updatingId === ad.id
                    ? "Updating..."
                    : "Approve"}
                </button>

                <button
                  style={styles.rejectButton}
                  disabled={updatingId === ad.id}
                  onClick={() =>
                    updateStatus(ad.id, "rejected")
                  }
                >
                  {updatingId === ad.id
                    ? "Updating..."
                    : "Reject"}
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
    maxWidth: "1000px",
    margin: "auto",
    padding: "20px",
    fontFamily: "Arial, sans-serif",
  },

  subtitle: {
    color: "#666",
    marginBottom: "15px",
  },

  backButton: {
    padding: "10px 15px",
    background: "#333",
    color: "white",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
    marginBottom: "20px",
  },

  sectionTitle: {
    marginTop: "30px",
  },

  stats: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))",
    gap: "12px",
    marginBottom: "25px",
  },

  paymentStats: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
    gap: "12px",
    marginBottom: "30px",
  },

  statCard: {
    background: "#f1f5f9",
    padding: "15px",
    borderRadius: "8px",
    textAlign: "center",
  },

  pendingCard: {
    background: "#fef3c7",
    color: "#92400e",
    padding: "15px",
    borderRadius: "8px",
    textAlign: "center",
  },

  revenueCard: {
    background: "#dcfce7",
    color: "#166534",
    padding: "15px",
    borderRadius: "8px",
    textAlign: "center",
  },

  headingRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "10px",
    flexWrap: "wrap",
  },

  refreshButton: {
    padding: "9px 15px",
    background: "#2563eb",
    color: "white",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
  },

  productCard: {
    border: "1px solid #ddd",
    borderRadius: "10px",
    padding: "18px",
    marginBottom: "15px",
    background: "white",
  },

  adCard: {
    border: "1px solid #ddd",
    borderRadius: "10px",
    padding: "18px",
    marginBottom: "15px",
    background: "white",
  },

  status: {
    fontWeight: "bold",
    textTransform: "capitalize",
  },

  proofSection: {
    marginTop: "15px",
    padding: "12px",
    background: "#f8fafc",
    borderRadius: "8px",
  },

  proofButton: {
    display: "block",
    marginTop: "10px",
    padding: "10px 15px",
    background: "#2563eb",
    color: "white",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
  },

  muted: {
    color: "#777",
  },

  actions: {
    display: "flex",
    gap: "10px",
    marginTop: "15px",
    flexWrap: "wrap",
  },

  approveButton: {
    padding: "10px 18px",
    background: "#16a34a",
    color: "white",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
  },

  rejectButton: {
    padding: "10px 18px",
    background: "#dc2626",
    color: "white",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
  },

  success: {
    color: "green",
    background: "#dcfce7",
    padding: "10px",
    borderRadius: "6px",
  },

  error: {
    color: "red",
    background: "#fee2e2",
    padding: "10px",
    borderRadius: "6px",
  },
};
