
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../lib/supabase";
import { useLanguage } from "./language-context";

export default function Home() {
  const { language, changeLanguage, t } = useLanguage();

  const [categories, setCategories] = useState([]);
  const [listings, setListings] = useState([]);
  const [featuredAds, setFeaturedAds] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [loading, setLoading] = useState(true);
  const [featuredLoading, setFeaturedLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    async function loadCategories() {
      const { data, error } = await supabase
        .from("categories")
        .select("*");

      if (error) {
        console.error("Loading categories failed:", error.message);
        return;
      }

      setCategories(data || []);
    }

    async function loadListings() {
      const { data, error } = await supabase
        .from("listings")
        .select(`
          id,
          title,
          description,
          price,
          currency,
          city,
          category_id,
          created_at,
          listing_images(image_url)
        `)
        .eq("status", "active")
        .order("created_at", { ascending: false });

      if (!error) {
        setListings(data || []);
      } else {
        console.error("Loading listings failed:", error.message);
      }

      setLoading(false);
    }

    async function loadFeaturedAds() {
      const now = new Date().toISOString();

      const { data, error } = await supabase
        .from("featured_ads")
        .select(`
          id,
          listing_id,
          start_at,
          expires_at,
          amount,
          listings (
            id,
            title,
            description,
            price,
            currency,
            city,
            category_id,
            listing_images(image_url)
          )
        `)
        .eq("status", "approved")
        .lte("start_at", now)
        .gt("expires_at", now)
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Loading featured ads failed:", error.message);
      } else {
        setFeaturedAds(data || []);
      }

      setFeaturedLoading(false);
    }

    async function checkUser() {
      const {
        data: { user: currentUser }
      } = await supabase.auth.getUser();

      setUser(currentUser);

      if (currentUser) {
        await checkAdmin(currentUser.id);
        loadUnreadMessages(currentUser.id);
      } else {
        setIsAdmin(false);
      }
    }

    async function checkAdmin(userId) {
      const { data, error } = await supabase
        .from("admin_users")
        .select("user_id")
        .eq("user_id", userId)
        .maybeSingle();

      if (error) {
        console.error("Admin check failed:", error.message);
        setIsAdmin(false);
        return;
      }

      setIsAdmin(!!data);
    }

    loadCategories();
    loadListings();
    loadFeaturedAds();
    checkUser();

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const currentUser = session?.user || null;

      setUser(currentUser);

      if (currentUser) {
        setIsAdmin(false);
        checkAdmin(currentUser.id);
        loadUnreadMessages(currentUser.id);
      } else {
        setIsAdmin(false);
        setUnreadCount(0);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  async function loadUnreadMessages(userId) {
    const { count, error } = await supabase
      .from("inquiries")
      .select("id", { count: "exact", head: true })
      .eq("buyer_id", userId)
      .not("seller_reply", "is", null)
      .is("buyer_read_at", null);

    if (error) {
      console.error("Unread messages error:", error.message);
      return;
    }

    setUnreadCount(count || 0);
  }

  async function handleLogout() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      alert(error.message);
    } else {
      setUser(null);
      setIsAdmin(false);
      setUnreadCount(0);
      window.location.href = "/";
    }
  }

  function matchesFilters(item) {
    const matchesSearch =
      `${item.title} ${item.city || ""}`
        .toLowerCase()
        .includes(search.toLowerCase());

    const matchesCategory =
      selectedCategory === "all" ||
      item.category_id === selectedCategory;

    return matchesSearch && matchesCategory;
  }

  const uniqueFeaturedProducts = Array.from(
    new Map(
      featuredAds
        .filter((ad) => ad.listings)
        .map((ad) => [ad.listing_id, ad.listings])
    ).values()
  );

  const featuredListingIds = new Set(
    featuredAds
      .filter((ad) => ad.listings)
      .map((ad) => ad.listing_id)
  );

  const filteredListings = listings.filter(
    (item) =>
      !featuredListingIds.has(item.id) &&
      matchesFilters(item)
  );

  const filteredFeaturedAds = uniqueFeaturedProducts.filter(
    matchesFilters
  );

  function selectCategory(categoryId) {
    setSelectedCategory(categoryId);

    document.getElementById("products")?.scrollIntoView({
      behavior: "smooth"
    });
  }

  function renderProductCards(items) {
    return (
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))",
          gap: "20px"
        }}
      >
        {items.map((item) => (
          <Link
            key={item.id}
            href={`/product/${item.id}`}
            style={{
              textDecoration: "none",
              color: "inherit"
            }}
          >
            <div
              style={{
                background: "white",
                borderRadius: "12px",
                overflow: "hidden",
                boxShadow: "0 2px 8px #00000010",
                cursor: "pointer",
                height: "100%"
              }}
            >
              {item.listing_images?.[0]?.image_url ? (
                <img
                  src={item.listing_images[0].image_url}
                  alt={item.title}
                  style={{
                    width: "100%",
                    height: "190px",
                    objectFit: "cover"
                  }}
                />
              ) : (
                <div
                  style={{
                    height: "190px",
                    display: "grid",
                    placeItems: "center",
                    background: "#e1eee7"
                  }}
                >
                  {t("noPhoto")}
                </div>
              )}

              <div style={{ padding: "15px" }}>
                <h3>{item.title}</h3>

                <p
                  style={{
                    color: "#16804a",
                    fontWeight: "bold",
                    fontSize: "19px"
                  }}
                >
                  {Number(item.price).toLocaleString()} {item.currency}
                </p>

                <p>📍 {item.city}</p>

                <p>{item.description}</p>

                <p
                  style={{
                    color: "#15803d",
                    fontWeight: "bold"
                  }}
                >
                  {t("viewDetails")} →
                </p>
              </div>
            </div>
          </Link>
        ))}
      </div>
    );
  }

  return (
    <main
      style={{
        fontFamily: "Arial, sans-serif",
        background: "#f5f7fa",
        minHeight: "100vh",
        color: "#172033"
      }}
    >
      <header
        style={{
          background: "#123b2c",
          color: "white",
          padding: "20px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "15px"
        }}
      >
        <h1>EthioMarket</h1>

        <nav
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: "8px"
          }}
        >
          <Link href="/" style={navLink}>
            {t("home")}
          </Link>

          {user ? (
            <>
              {isAdmin && (
                <Link
                  href="/admin"
                  style={{
                    ...navLink,
                    background: "#e99b27",
                    color: "#172033",
                    padding: "10px 12px",
                    borderRadius: "6px",
                    fontWeight: "bold"
                  }}
                >
                  {t("admin")}
                </Link>
              )}

              <Link href="/my-inquiries" style={navLink}>
                {t("messages")}
                {unreadCount > 0 && (
                  <span
                    style={{
                      background: "#dc2626",
                      color: "white",
                      borderRadius: "50%",
                      padding: "3px 8px",
                      marginLeft: "6px",
                      fontSize: "12px",
                      fontWeight: "bold"
                    }}
                  >
                    {unreadCount}
                  </span>
                )}
              </Link>

              <Link href="/favorites" style={navLink}>
                ❤️ {t("favorites")}
              </Link>

              <Link href="/inquiries" style={navLink}>
                {t("inbox")}
              </Link>

              <Link href="/listings/new" style={navLink}>
                {t("sell")}
              </Link>

              <button
                onClick={handleLogout}
                style={logoutButton}
              >
                {t("logout")}
              </button>
            </>
          ) : (
            <>
              <Link href="/login" style={navLink}>
                {t("login")}
              </Link>

              <Link href="/register" style={navLink}>
                {t("register")}
              </Link>

              <Link href="/listings/new" style={navLink}>
                {t("sell")}
              </Link>
            </>
          )}

          <select
            value={language}
            onChange={(e) => changeLanguage(e.target.value)}
            aria-label="Select language"
            style={{
              padding: "10px",
              borderRadius: "6px",
              border: "1px solid #ccc",
              background: "white",
              color: "#172033",
              cursor: "pointer",
              fontSize: "14px"
            }}
          >
            <option value="en">English</option>
            <option value="am">አማርኛ</option>
            <option value="sid">Sidamu Afoo</option>
            <option value="om">Afaan Oromoo</option>
          </select>
        </nav>
      </header>

      <section
        style={{
          textAlign: "center",
          padding: "65px 20px",
          background: "#e1eee7"
        }}
      >
        <h2 style={{ fontSize: "32px" }}>
          {t("hero")}
        </h2>

        <p>{t("subtitle")}</p>

        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("search")}
          style={{
            padding: "15px",
            width: "min(90%, 420px)",
            border: "1px solid #ccc",
            borderRadius: "8px",
            marginTop: "15px"
          }}
        />

        <p>
          <a
            href="#products"
            style={{
              display: "inline-block",
              padding: "14px 25px",
              background: "#e99b27",
              color: "#172033",
              textDecoration: "none",
              borderRadius: "8px",
              marginTop: "15px",
              fontWeight: "bold"
            }}
          >
            {t("browse")}
          </a>
        </p>
      </section>

      <section style={{ padding: "30px 20px" }}>
        <h2>{t("categories")}</h2>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(140px,1fr))",
            gap: "15px"
          }}
        >
          <button
            onClick={() => selectCategory("all")}
            style={{
              ...categoryStyle,
              background:
                selectedCategory === "all" ? "#123b2c" : "white",
              color:
                selectedCategory === "all" ? "white" : "#172033"
            }}
          >
            {t("allCategories")}
          </button>

          {categories.map((category) => (
            <button
              key={category.id}
              onClick={() => selectCategory(category.id)}
              style={{
                ...categoryStyle,
                background:
                  selectedCategory === category.id
                    ? "#123b2c"
                    : "white",
                color:
                  selectedCategory === category.id
                    ? "white"
                    : "#172033"
              }}
            >
              {category.name}
            </button>
          ))}
        </div>
      </section>

      <section style={{ padding: "30px 20px" }}>
        <h2
          style={{
            color: "#123b2c",
            fontSize: "26px"
          }}
        >
          ⭐ {t("featured")}
        </h2>

        <p style={{ color: "#64748b" }}>
          {t("subtitle")}
        </p>

        {featuredLoading ? (
          <p>Loading featured products...</p>
        ) : filteredFeaturedAds.length === 0 ? (
          <p>No featured products available right now.</p>
        ) : (
          renderProductCards(filteredFeaturedAds)
        )}
      </section>

      <section id="products" style={{ padding: "30px 20px" }}>
        <h2>
          {selectedCategory === "all"
            ? t("latest")
            : categories.find(
                (category) => category.id === selectedCategory
              )?.name || "Selected Category"}
        </h2>

        {loading || featuredLoading ? (
          <p>Loading products...</p>
        ) : filteredListings.length === 0 ? (
          <p>{t("noProducts")}</p>
        ) : (
          renderProductCards(filteredListings)
        )}
      </section>

      <section
        style={{
          background: "#123b2c",
          color: "white",
          padding: "35px 20px",
          textAlign: "center"
        }}
      >
        <h2>{t("advertise")}</h2>

        <p>{t("advertiseText")}</p>

        <Link
          href="/featured-request"
          style={{
            display: "inline-block",
            background: "#e99b27",
            color: "#172033",
            padding: "13px 22px",
            textDecoration: "none",
            borderRadius: "8px",
            fontWeight: "bold"
          }}
        >
          {t("advertiseNow")}
        </Link>
      </section>

      <footer
        style={{
          textAlign: "center",
          padding: "25px",
          background: "#10291f",
          color: "white"
        }}
      >
        © 2026 EthioMarket. All rights reserved.
      </footer>
    </main>
  );
}

const navLink = {
  color: "white",
  margin: "5px",
  textDecoration: "none",
  fontSize: "14px"
};

const logoutButton = {
  background: "#e99b27",
  color: "#172033",
  border: "none",
  padding: "10px 14px",
  borderRadius: "6px",
  cursor: "pointer",
  fontWeight: "bold"
};

const categoryStyle = {
  padding: "25px 12px",
  border: "none",
  borderRadius: "10px",
  textAlign: "center",
  boxShadow: "0 2px 8px #00000010",
  cursor: "pointer",
  fontSize: "14px",
  fontWeight: "bold"
};
