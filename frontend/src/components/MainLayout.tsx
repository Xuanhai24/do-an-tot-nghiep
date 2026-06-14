import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  api,
  getGuestCartCount,
  getStoredUser,
  guestCartUpdatedEvent,
  logout,
  serverCartUpdatedEvent,
} from "@/lib/api";
import SupportChatWidget from "@/components/SupportChatWidget";
import { ShoppingCart, Search, User, Phone } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Product, ProductListResponse } from "@/types/models";

export default function MainLayout() {
  const user = getStoredUser();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchQuery, setSearchQuery] = useState("");
  const [cartCount, setCartCount] = useState(0);
  const [searchSuggestions, setSearchSuggestions] = useState<Product[]>([]);
  const [isSuggestOpen, setIsSuggestOpen] = useState(false);
  const [isSuggestLoading, setIsSuggestLoading] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  const refreshCartCount = useCallback(async () => {
    if (!user) {
      setCartCount(getGuestCartCount());
      return;
    }

    try {
      const response = await api.get<{ items: Array<{ quantity: number }> }>(
        "/cart",
      );
      const nextCount = response.data.items.reduce(
        (sum, item) => sum + item.quantity,
        0,
      );
      setCartCount(nextCount);
    } catch {
      setCartCount(0);
    }
  }, [user]);

  useEffect(() => {
    void refreshCartCount();
  }, [refreshCartCount, location.pathname]);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "smooth" });
  }, [location.pathname]);

  useEffect(() => {
    const onGuestCartUpdated = () => {
      if (!user) {
        setCartCount(getGuestCartCount());
      }
    };

    const onServerCartUpdated = () => {
      if (user) {
        void refreshCartCount();
      }
    };

    const onStorage = (event: StorageEvent) => {
      if (!user && event.key === "crazybone_guest_cart") {
        setCartCount(getGuestCartCount());
      }
    };

    window.addEventListener(guestCartUpdatedEvent, onGuestCartUpdated);
    window.addEventListener(serverCartUpdatedEvent, onServerCartUpdated);
    window.addEventListener("storage", onStorage);

    return () => {
      window.removeEventListener(guestCartUpdatedEvent, onGuestCartUpdated);
      window.removeEventListener(serverCartUpdatedEvent, onServerCartUpdated);
      window.removeEventListener("storage", onStorage);
    };
  }, [refreshCartCount, user]);

  useEffect(() => {
    const query = searchQuery.trim();
    if (query.length < 2) {
      setSearchSuggestions([]);
      setIsSuggestOpen(false);
      setIsSuggestLoading(false);
      return;
    }

    const timer = window.setTimeout(async () => {
      try {
        setIsSuggestLoading(true);
        const res = await api.get<ProductListResponse>("/products", {
          params: {
            q: query,
            page: 1,
            pageSize: 6,
            sort: "popular",
          },
        });
        setSearchSuggestions(res.data.items);
        setIsSuggestOpen(true);
      } catch {
        setSearchSuggestions([]);
      } finally {
        setIsSuggestLoading(false);
      }
    }, 250);

    return () => {
      window.clearTimeout(timer);
    };
  }, [searchQuery]);

  useEffect(() => {
    const handleDocumentClick = (event: MouseEvent) => {
      if (!searchBoxRef.current) return;
      const target = event.target as Node;
      if (!searchBoxRef.current.contains(target)) {
        setIsSuggestOpen(false);
      }
    };

    document.addEventListener("mousedown", handleDocumentClick);
    return () => {
      document.removeEventListener("mousedown", handleDocumentClick);
    };
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setIsSuggestOpen(false);
      navigate(`/products?q=${encodeURIComponent(searchQuery)}`);
    }
  };

  const handlePickSuggestion = (productId: string, productName: string) => {
    setSearchQuery(productName);
    setIsSuggestOpen(false);
    navigate(`/products/${productId}`);
  };

  const handleLogout = () => {
    logout();
    navigate("/");
    window.location.reload();
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)] font-sans">
      {/* Top Banner */}
      <div className="bg-[#f0f0f0] text-xs text-gray-600 py-1.5 hidden md:block">
        <div className="standard-container flex justify-between items-center">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1">
              <Phone size={12} /> Hotline: 1900 6868
            </span>
            <span className="text-gray-500">
              Hỗ trợ từ 08:00 - 22:00 mỗi ngày
            </span>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/orders" className="hover:text-[var(--brand)]">
              Tra cứu đơn hàng
            </Link>
            <Link to="/faq" className="hover:text-[var(--brand)]">
              Hỗ trợ
            </Link>
          </div>
        </div>
      </div>

      {/* Main Header */}
      <header className="bg-white sticky pb-4 top-0 z-40 shadow-sm border-b border-[var(--border)]">
        <div
          style={{ marginTop: "12px" }}
          className="standard-container py-3 flex items-center justify-between gap-4 md:gap-8"
        >
          {/* Logo */}
          <Link
            to="/"
            className="flex-shrink-0 flex flex-col items-start hover:opacity-90 transition"
          >
            <span className="text-2xl md:text-3xl font-extrabold tracking-tight text-[var(--brand)]">
              CRAZYBONE
            </span>
            <span className="text-[9px] uppercase font-bold tracking-[0.2em] text-gray-400 hidden md:block">
              Thời Trang Nam Nữ
            </span>
          </Link>

          {/* Search Bar */}
          <div
            ref={searchBoxRef}
            className="flex-1 max-w-2xl hidden md:block relative"
          >
            <form onSubmit={handleSearch} className="flex w-full">
              <input
                type="text"
                placeholder="Hôm nay bạn muốn tìm gì? (Áo thun, quần jeans,...)"
                className="w-full border border-[var(--brand)] bg-white rounded-l-md px-4 py-2.5 text-sm outline-none focus:ring-1 focus:ring-red-100 transition"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => {
                  if (
                    searchSuggestions.length > 0 ||
                    searchQuery.trim().length >= 2
                  ) {
                    setIsSuggestOpen(true);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setIsSuggestOpen(false);
                  }
                }}
              />
              <button
                type="submit"
                className="bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-white px-6 py-2.5 rounded-r-md transition flex items-center justify-center"
              >
                <Search size={18} />
              </button>
            </form>

            {isSuggestOpen && (
              <div className="absolute left-0 right-0 top-full mt-2 z-50 overflow-hidden rounded-lg border border-gray-100 bg-white shadow-xl">
                {isSuggestLoading ? (
                  <div className="px-4 py-3 text-sm text-gray-500">
                    Đang tìm gợi ý...
                  </div>
                ) : searchSuggestions.length > 0 ? (
                  <>
                    <ul className="max-h-80 overflow-y-auto py-1">
                      {searchSuggestions.map((item) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() =>
                              handlePickSuggestion(item.id, item.name)
                            }
                            className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-gray-50"
                          >
                            <div className="h-10 w-10 shrink-0 overflow-hidden rounded bg-gray-100">
                              {item.imageUrl ? (
                                <img
                                  src={item.imageUrl}
                                  alt={item.name}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-gray-400">
                                  <Search size={14} />
                                </div>
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium text-gray-800">
                                {item.name}
                              </p>
                              <p className="truncate text-xs text-gray-500">
                                {item.category}
                              </p>
                            </div>
                          </button>
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        setIsSuggestOpen(false);
                        navigate(
                          `/products?q=${encodeURIComponent(searchQuery.trim())}`,
                        );
                      }}
                      className="w-full border-t border-gray-100 px-4 py-2.5 text-left text-sm font-semibold text-[var(--brand)] hover:bg-orange-50"
                    >
                      Xem tất cả kết quả cho "{searchQuery.trim()}"
                    </button>
                  </>
                ) : (
                  <div className="px-4 py-3 text-sm text-gray-500">
                    Không có gợi ý phù hợp.
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Icons */}
          <div className="flex items-center gap-5 md:gap-6 flex-shrink-0">
            <button className="md:hidden text-gray-700">
              <Search size={22} />
            </button>

            <Link
              to="/cart"
              className="relative text-gray-700 hover:text-[var(--brand)] transition group flex items-center justify-center"
            >
              <ShoppingCart
                size={26}
                className="group-hover:scale-105 transition-transform"
              />
              <span className="absolute -top-1.5 -right-2 bg-[var(--brand)] text-white text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center border border-white shadow-sm">
                {cartCount > 99 ? "99+" : cartCount}
              </span>
            </Link>

            <div className="relative group cursor-pointer z-50">
              <Link
                to={user ? "/account" : "/login"}
                className="flex flex-col items-center text-gray-700 hover:text-[var(--brand)] transition"
              >
                <User
                  size={26}
                  className="group-hover:scale-105 transition-transform"
                />
              </Link>
              {user ? (
                <div className="absolute right-0 top-full mt-3 w-40 bg-white shadow-xl rounded-lg py-2 border border-gray-100 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all">
                  <div className="px-4 py-2 border-b border-gray-100 mb-1">
                    <p className="text-xs text-gray-500">Chào,</p>
                    <p className="text-sm font-bold text-gray-800 truncate">
                      {user.email.split("@")[0]}
                    </p>
                  </div>
                  <Link
                    to="/account"
                    className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 hover:text-[var(--brand)]"
                  >
                    Tài khoản
                  </Link>
                  <Link
                    to="/orders"
                    className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 hover:text-[var(--brand)]"
                  >
                    Đơn mua
                  </Link>
                  <Link
                    to="/wishlist"
                    className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 hover:text-[var(--brand)]"
                  >
                    Yêu thích
                  </Link>

                  {user.role === "admin" && (
                    <div className="border-t border-gray-100 my-1 pt-1">
                      <Link
                        to="/admin"
                        className="block px-4 py-2 text-sm font-bold text-[var(--brand)] hover:bg-orange-50 bg-orange-50/50"
                      >
                        Trang quản trị
                      </Link>
                    </div>
                  )}

                  <div className="border-t border-gray-100 my-1 pt-1">
                    <button
                      onClick={handleLogout}
                      className="w-full text-left block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 hover:text-red-600 font-medium"
                    >
                      Đăng xuất
                    </button>
                  </div>
                </div>
              ) : (
                <div className="absolute right-0 top-full mt-3 w-40 bg-white shadow-xl rounded-lg py-2 border border-gray-100 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all">
                  <Link
                    to="/login"
                    className="block px-4 py-2 text-sm text-gray-800 font-medium hover:bg-gray-50 hover:text-[var(--brand)]"
                  >
                    Đăng nhập
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 pb-16 pt-5">
        <div className="standard-container">
          <Outlet />
        </div>
      </main>

      {/* Standard Footer */}
      <footer className="mt-auto border-t border-[var(--border)] bg-white">
        <div className="standard-container">
          <div className="grid grid-cols-1 gap-8 py-10 text-sm md:grid-cols-4">
            <div>
              <h3 className="mb-4 text-sm font-bold uppercase tracking-wide text-gray-900">
                Chăm sóc khách hàng
              </h3>
              <ul className="space-y-2 text-gray-600">
                <li>
                  <Link to="/faq" className="hover:text-[var(--brand)]">
                    Trung tâm trợ giúp
                  </Link>
                </li>
                <li>
                  <Link to="/orders" className="hover:text-[var(--brand)]">
                    Tra cứu đơn hàng
                  </Link>
                </li>
                <li>
                  <Link
                    to="/shipping-policy"
                    className="hover:text-[var(--brand)]"
                  >
                    Giao hàng & Nhận hàng
                  </Link>
                </li>
                <li>
                  <Link
                    to="/return-policy"
                    className="hover:text-[var(--brand)]"
                  >
                    Chính sách Đổi trả
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h3 className="mb-4 text-sm font-bold uppercase tracking-wide text-gray-900">
                Về Crazybone
              </h3>
              <ul className="space-y-2 text-gray-600">
                <li>
                  <Link to="/about" className="hover:text-[var(--brand)]">
                    Giới thiệu
                  </Link>
                </li>
                <li>
                  <Link to="/benchmark" className="hover:text-[var(--brand)]">
                    So sánh đối thủ
                  </Link>
                </li>
                <li>
                  <Link to="/terms" className="hover:text-[var(--brand)]">
                    Điều khoản dịch vụ
                  </Link>
                </li>
                <li>
                  <Link
                    to="/privacy-policy"
                    className="hover:text-[var(--brand)]"
                  >
                    Chính sách bảo mật
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h3 className="mb-4 text-sm font-bold uppercase tracking-wide text-gray-900">
                Liên hệ
              </h3>
              <div className="space-y-2 text-gray-600">
                <p>
                  <span className="font-semibold text-gray-800">Hotline:</span>{" "}
                  1900 6868
                </p>
                <p>
                  <span className="font-semibold text-gray-800">Email:</span>{" "}
                  support@crazybone.vn
                </p>
                <p>
                  <span className="font-semibold text-gray-800">Địa chỉ:</span>{" "}
                  ICTU, Thái Nguyên
                </p>
                <div className="mt-3 flex gap-2">
                  <span className="rounded border border-gray-200 px-3 py-1.5 text-xs font-bold">
                    VNPay
                  </span>
                  <span className="rounded border border-gray-200 px-3 py-1.5 text-xs font-bold">
                    COD
                  </span>
                </div>
              </div>
            </div>
            <div>
              <h3 className="mb-4 text-sm font-bold uppercase tracking-wide text-gray-900">
                Nhận ưu đãi
              </h3>
              <p className="mb-3 text-gray-600">
                Nhận thông tin bộ sưu tập mới và ưu đãi độc quyền mỗi tuần.
              </p>
              <div className="flex overflow-hidden rounded-lg border border-[var(--brand)]">
                <input
                  type="text"
                  placeholder="Email của bạn"
                  className="w-full px-3 py-2 text-sm outline-none"
                />
                <button className="bg-[var(--brand)] px-4 text-sm font-bold text-white transition hover:bg-[var(--brand-hover)]">
                  Gửi
                </button>
              </div>
              <p className="mt-2 text-xs text-gray-500">
                Bằng cách đăng ký, bạn đồng ý nhận email marketing từ Crazybone.
              </p>
            </div>
          </div>

          <div className="flex flex-col items-start justify-between gap-2 border-t border-gray-100 py-5 text-xs text-gray-500 md:flex-row md:items-center">
            <p>© 2026 Crazybone Fashion. All rights reserved.</p>
            <div className="flex items-center gap-4">
              <Link to="/terms" className="hover:text-[var(--brand)]">
                Điều khoản
              </Link>
              <Link to="/privacy-policy" className="hover:text-[var(--brand)]">
                Bảo mật
              </Link>
              <Link to="/faq" className="hover:text-[var(--brand)]">
                Hỗ trợ
              </Link>
            </div>
          </div>
        </div>
      </footer>

      <SupportChatWidget />
    </div>
  );
}
