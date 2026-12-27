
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
  const [deletingListingId, setDeletingListingId] = useState("");
  const [proofLoading, setProofLoading] = useState("");

  // PRODUCT MANAGEMENT FILTERS

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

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

  // LOAD PRODUCTS AND SELLER NAMES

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

  // APPROVE OR REJECT PENDING PRODUCT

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
          ? "Product approved successfully."
          : "Product rejected successfully."
      );

      await loadListings();
    }

    setUpdatingListingId("");
  }

  // RESTORE REJECTED PRODUCT

  async function restoreProduct(listingId) {
    const confirmed = window.confirm(
      "Are you sure you want to restore this rejected product? It will become active and visible on the marketplace."
    );

    if (!confirmed) return;

    setUpdatingListingId(listingId);
    setError("");
    setMessage("");

    const { data, error } = await supabase
      .from("listings")
      .update({ status: "active" })
      .eq("id", listingId)
      .eq("status", "rejected")
      .select("id")
      .maybeSingle();

    if (error) {
      setError("Could not restore product: " + error.message);
    } else if (!data) {
      setError("Product could not be restored.");
    } else {
      setMessage("Product restored successfully and is now active.");
      await loadListings();
    }

    setUpdatingListingId("");
  }

  // DELETE PRODUCT

  async function deleteProduct(listingId, title) {
    const confirmed = window.confirm(
      `WARNING: Permanently delete "${title}"? This action cannot be undone.`
    );

    if (!confirmed) return;

    setDeletingListingId(listingId);
    setError("");
    setMessage("");

    const { error } = await supabase
      .from("listings")
      .delete()
      .eq("id", listingId);

    if (error) {
      setError("Product deletion failed: " + error.message);
    } else {
      setMessage("Product deleted successfully.");
      await loadListings();
    }

    setDeletingListingId("");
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

  // SEARCH AND FILTER ALL PRODUCTS

  const filteredProducts = listings.filter((item) => {
    const search = searchTerm.toLowerCase().trim();

    const matchesSearch =
      !search ||
      (item.title || "").toLowerCase().includes(search) ||
      (item.seller_name || "").toLowerCase().includes(search) ||
      (item.city || "").toLowerCase().includes(search);

    const matchesStatus =
      statusFilter === "all" ||
      item.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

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

      {/* PRODUCT STATISTICS */}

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

      {/* PENDING PRODUCT APPROVAL */}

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

      {/* ALL PRODUCT MANAGEMENT */}

      <h2 style={styles.sectionTitle}>
        All Product Management
      </h2>

      <p style={styles.subtitle}>
        Search, filter, restore or remove marketplace listings.
      </p>

      <div style={styles.filterContainer}>
        <input
          type="text"
          placeholder="Search by product, seller or city..."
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
          <option value="active">Active</option>
          <option value="pending">Pending</option>
          <option value="rejected">Rejected</option>
          <option value="draft">Draft</option>
          <option value="expired">Expired</option>
        </select>

        <button
          style={styles.refreshButton}
          onClick={loadListings}
        >
          Refresh
        </button>
      </div>

      <p>
        Showing {filteredProducts.length} of {listings.length} products.
      </p>

      {filteredProducts.length === 0 ? (
        <p>No products match your search or filter.</p>
      ) : (
        filteredProducts.map((item) => (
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
              {item.status === "rejected" && (
                <button
                  style={styles.approveButton}
                  disabled={updatingListingId === item.id}
                  onClick={() => restoreProduct(item.id)}
                >
                  {updatingListingId === item.id
                    ? "Restoring..."
                    : "Restore Product"}
                </button>
              )}

              {item.status === "pending" && (
                <>
                  <button
                    style={styles.approveButton}
                    disabled={updatingListingId === item.id}
                    onClick={() =>
                      updateListingStatus(item.id, "active")
                    }
                  >
                    Approve
                  </button>

                  <button
                    style={styles.rejectButton}
                    disabled={updatingListingId === item.id}
                    onClick={() =>
                      updateListingStatus(item.id, "rejected")
                    }
                  >
                    Reject
                  </button>
                </>
              )}

              <button
                style={styles.deleteButton}
                disabled={deletingListingId === item.id}
                onClick={() =>
                  deleteProduct(
                    item.id,
                    item.title || "Untitled Product"
                  )
                }
              >
                {deletingListingId === item.id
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
  <strong>Currency:</strong>{" "}
  {ad.listings?.currency ?? "ETB"}
</p>
