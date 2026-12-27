
"use client";

import { createContext, useContext, useEffect, useState } from "react";

const LanguageContext = createContext(null);

const translations = {
  en: {
    home: "Home",
    login: "Login",
    register: "Register",
    logout: "Logout",
    sell: "Sell Product",
    messages: "My Messages",
    favorites: "My Favorites",
    inbox: "Seller Inbox",
    admin: "Admin Dashboard",
    hero: "Buy and Sell Across Ethiopia",
    subtitle: "Discover great products and advertise your business.",
    search: "Search products or city...",
    browse: "Browse Products",
    categories: "Explore Categories",
    allCategories: "All Categories",
    featured: "Featured Products",
    latest: "Latest Products",
    viewDetails: "View Details",
    noProducts: "No products found in this category.",
    advertise: "Promote Your Advertisement",
    advertiseText: "Make your listing stand out with Featured Ads.",
    advertiseNow: "Advertise Now",
    noPhoto: "No product photo"
  },

  am: {
    home: "መነሻ",
    login: "ግባ",
    register: "ተመዝገብ",
    logout: "ውጣ",
    sell: "ምርት ሽጥ",
    messages: "መልዕክቶቼ",
    favorites: "የምወዳቸው",
    inbox: "የሻጭ መልዕክቶች",
    admin: "የአስተዳዳሪ ገጽ",
    hero: "በኢትዮጵያ ይግዙ እና ይሽጡ",
    subtitle: "ጥሩ ምርቶችን ያግኙ እና ንግድዎን ያስተዋውቁ።",
    search: "ምርቶችን ወይም ከተማን ይፈልጉ...",
    browse: "ምርቶችን ይመልከቱ",
    categories: "ምድቦችን ይመልከቱ",
    allCategories: "ሁሉም ምድቦች",
    featured: "ተለይተው የቀረቡ ምርቶች",
    latest: "አዳዲስ ምርቶች",
    viewDetails: "ዝርዝር ይመልከቱ",
    noProducts: "በዚህ ምድብ ምንም ምርት አልተገኘም።",
    advertise: "ማስታወቂያዎን ያስተዋውቁ",
    advertiseText: "በተለዩ ማስታወቂያዎች ምርትዎን ያጉሉ።",
    advertiseNow: "አሁን ያስተዋውቁ",
    noPhoto: "የምርት ፎቶ የለም"
  },

  sid: {
    home: "Mine",
    login: "e'i",
    register: "booreesami",
    logout: "fuli",
    sell: "uuduue hiri",
    messages: "Erga'uwa",
    favorites: "Jaallatamino",
    inbox: "Erga'uwa",
    admin: "Admin",
    hero: "Ethiopiya giddo Shiqqi nna Halaali",
    subtitle: "Meeshaa la'anno nna loosu uduunne qixxeessi.",
    search: "Meeshaa woy katama Hasi...",
    browse: "Meeshaa La'i",
    categories: "Meeshaa Diri",
    allCategories: "Baala Diri",
    featured: "Doorantino Meeshaa",
    latest: "Haaroo Meeshaa",
    viewDetails: "Tittiro La'i",
    noProducts: "Kuni dirinni meesha hoo'no.",
    advertise: "Loosu Uduunne Qixxeessi",
    advertiseText: "Meeshaa leellishate featured ads horoonsiri.",
    advertiseNow: "Amma Qixxeessi",
    noPhoto: "Meeshaa misile di'no"
  },

  om: {
    home: "Mana",
    login: "Seeni",
    register: "Galmaa'i",
    logout: "Ba'i",
    sell: "Meeshaa Gurguri",
    messages: "Ergaalee Koo",
    favorites: "Kan Ani Jaalladhu",
    inbox: "Ergaalee Gurguraa",
    admin: "Bulchiinsa",
    hero: "Itoophiyaa Keessatti Bitaa fi Gurguraa",
    subtitle: "Meeshaalee gaarii argadhaa, daldala keessanis beeksisaa.",
    search: "Meeshaa ykn magaalaa barbaadi...",
    browse: "Meeshaalee Ilaali",
    categories: "Ramaddiiwwan Ilaali",
    allCategories: "Ramaddiiwwan Hunda",
    featured: "Meeshaalee Addatti Filataman",
    latest: "Meeshaalee Haaraa",
    viewDetails: "Bal'ina Ilaali",
    noProducts: "Ramaddii kana keessatti meeshaan hin argamne.",
    advertise: "Beeksisa Keessan Guddisaa",
    advertiseText: "Beeksisa addaa fayyadamuun meeshaa keessan mul'isaa.",
    advertiseNow: "Amma Beeksisaa",
    noPhoto: "Suuraan meeshaa hin jiru"
  }
};

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState("en");

  useEffect(() => {
    const saved = localStorage.getItem("ethiomarket-language");
    if (saved && translations[saved]) {
      setLanguage(saved);
    }
  }, []);

  function changeLanguage(value) {
    setLanguage(value);
    localStorage.setItem("ethiomarket-language", value);
  }

  const t = (key) => translations[language]?.[key] || translations.en[key] || key;

  return (
    <LanguageContext.Provider value={{ language, changeLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);

  if (!context) {
    throw new Error("useLanguage must be used inside LanguageProvider");
  }

  return context;
}
