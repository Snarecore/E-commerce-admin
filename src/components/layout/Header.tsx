import { useState, useEffect, useRef, useMemo } from "react";
import { RiArrowDropDownLine, RiArrowDropRightLine, RiLogoutCircleLine } from "react-icons/ri";

import { FiSun, FiMoon, FiMonitor } from "react-icons/fi";
import { BsThreeDotsVertical } from "react-icons/bs";
import { GiHamburgerMenu } from "react-icons/gi";
import { FaFacebookMessenger } from "react-icons/fa";
import userAvatar from "/images/avatar.png";
import companyLogo from "/images/Admin-logo.png";
import { NavLink, useNavigate } from "react-router-dom";
import { GoDotFill } from "react-icons/go";
import { MdStorefront, MdOutlinePalette } from "react-icons/md";
import { useSetAtom } from "jotai";
import { logoutUserAtom } from "../../store/user-store";
import { useAtomValue } from "jotai";
import { userAtom } from "../../store/user-store";
import AdminNotificationDropdown from "./AdminNotificationDropdown";
import { useUnreadChatCount } from "../../hooks/useUnreadChatCount";
import { useAppearance } from "../../theme";
import { useAccess } from "../../hooks/usePermissions";
import { canAccessPath, filterNavigation } from "../../config/route-access";
import { ADMIN_MENU } from "../../config/admin-menu";
import { useEscapeKey } from "../../hooks/useEscapeKey";

const MenuItem = ({
	icon,
	text,
	className = "",
	onClick
}: {
	icon: React.ReactNode;
	text: string;
	className?: string;
	onClick?: () => void;
}) => (
	<button
		type="button"
		role="menuitem"
		className={`w-full text-left flex items-center gap-3 p-2 hover:bg-gray-50 cursor-pointer ${className}`}
		onClick={onClick}
	>
		<span aria-hidden="true">{icon}</span>
		<span>{text}</span>
	</button>
);

const Header = () => {
	const [showSidebarMenu, setShowSidebarMenu] = useState(false);
	const [showUserDropdown, setShowUserDropdown] = useState(false);
	const [showMenuDropdown, setShowMenuDropdown] = useState(false);
	const [openSubMenu, setOpenSubMenu] = useState<number | null>(null);
	const dropdownRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const handleClickOutside = (event: MouseEvent) => {
			if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
				setShowUserDropdown(false);
			}
		};

		document.addEventListener('mousedown', handleClickOutside);
		return () => {
			document.removeEventListener('mousedown', handleClickOutside);
		};
	}, []);

	// Escape closes whichever header menu is open.
	useEscapeKey(() => {
		setShowUserDropdown(false);
		setShowMenuDropdown(false);
		setShowSidebarMenu(false);
	}, showUserDropdown || showMenuDropdown || showSidebarMenu);

	const toggleSubMenu = (id: number) => {
		setOpenSubMenu(openSubMenu === id ? null : id);
	};

	const navigate = useNavigate();
	const setLogout = useSetAtom(logoutUserAtom);
	const userData = useAtomValue(userAtom);
	const { unreadChatCount } = useUnreadChatCount();
	const { resolved, setOverrides } = useAppearance();
	const isCollapsed = resolved.sidebarCollapse === 'collapsed';
	const isStaticHeader = resolved.headerStyle === 'static';

	const { loaded: accessLoaded, can, superAdmin } = useAccess();
	const menu = useMemo(
		() => (accessLoaded ? filterNavigation(ADMIN_MENU, (path) => canAccessPath(path, can, superAdmin)) : []),
		[accessLoaded, can, superAdmin],
	);

	const handleLogout = () => {
		setLogout(() => navigate("/login"));
	};

	return (
		<div
			className={`w-full ${
				isStaticHeader ? "relative" : "fixed top-0 right-0 z-40"
			} transition-all duration-300 ease-in-out ${
				isCollapsed ? "lg:w-[calc(100%-68px)]" : "lg:w-[calc(100%-232px)]"
			}`}
		>
			<div className="flex lg:hidden items-center justify-between px-4 h-14 border-b border-[var(--ui-header-border,var(--ui-border))] bg-[var(--ui-header-bg,var(--ui-surface))] transition-all ease-in-out duration-300">
				<button
					type="button"
					onClick={() => setShowSidebarMenu(!showSidebarMenu)}
					aria-label="Toggle navigation menu"
					aria-expanded={showSidebarMenu}
					className="text-[var(--color-primary)] cursor-pointer"
				>
					<GiHamburgerMenu size={22} aria-hidden="true" />
				</button>

				<img src={companyLogo} alt="admin logo" className="h-10 w-auto max-w-[180px] object-contain mx-auto" />

				<button
					type="button"
					onClick={() => setShowMenuDropdown(!showMenuDropdown)}
					aria-label="Account menu"
					aria-haspopup="menu"
					aria-expanded={showMenuDropdown}
					className="text-[var(--color-primary)] cursor-pointer"
				>
					<BsThreeDotsVertical size={20} aria-hidden="true" />
				</button>

				{showMenuDropdown && (
					<div role="menu" aria-label="Account" className="absolute top-12 right-0 bg-[var(--ui-surface)] shadow-xl rounded-lg border border-[var(--ui-border)] z-50 dropdown-menu p-2">
						<div className="flex items-center gap-1 bg-[var(--ui-surface-muted)] border-b border-[var(--ui-border)] p-2 rounded-md mb-2">
							<img
								src={userAvatar}
								alt="user"
								className="w-[45px] h-[45px] rounded-full border border-gray-200"
							/>
							<div>
								<p className="text-[15px] font-semibold text-[var(--ui-text)]">
									{userData?.name}
								</p>
								<p className="text-[12px] text-[var(--ui-text-muted)] capitalize">{userData?.role}</p>
							</div>
						</div>
						<MenuItem
							icon={<RiLogoutCircleLine />}
							text="Logout"
							className="text-red-500 font-medium hover:bg-red-50"
							onClick={handleLogout}
						/>
					</div>
				)}

				{showSidebarMenu && (
					<div
						className={`fixed top-12 left-0 w-64 h-full overflow-auto bg-white shadow-lg overflow-y-auto transform transition-transform duration-300 ease-in-out ${showSidebarMenu ? "translate-x-0" : "-translate-x-full"
							}`}
					>
						<div className="p-4">
							{menu.map((section) => (
								<div key={section.sectionName} className="p-2 mb-2">
									<p className="text-[12px] text-[#092c4c] font-bold mb-2">
										{section.sectionName}
									</p>

									{section.items.map((item) => {
										const isParentActive = item.subItems.some(
											(subItem) => subItem.path === location.pathname
										);
										const isOpen = openSubMenu === item.id;

										return (
											<div key={item.id}>
												<NavLink
													to={item.subItems.length > 0 ? "#" : item.path}
													className={`w-[200px] group px-[12px] py-[8px] flex items-center justify-between cursor-pointer rounded-md transition-all mb-[2px] ${isOpen || isParentActive
														? "bg-[#FFF7F0] text-[var(--color-primary)]"
														: "hover:bg-gray-100"
														}`}
													onClick={() => toggleSubMenu(item.id)}
												>
													<div className="flex items-center gap-2">
														<span
															className={`text-[18px] transition-all ${isOpen || isParentActive
																? "text-[var(--color-primary)]"
																: "text-[#5b6670] group-hover:text-[var(--color-primary)]"
																}`}
														>
															{item.icon}
														</span>
														<span
															className={`text-[14px] font-medium transition-all ${isOpen || isParentActive
																? "text-[var(--color-primary)]"
																: "text-[#5b6670] group-hover:text-[var(--color-primary)]"
																}`}
														>
															{item.name}
														</span>
														{item.name === "Chat" && unreadChatCount > 0 && (
															<span className="bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full shadow-xs ml-auto">
																{unreadChatCount > 9 ? "9+" : unreadChatCount}
															</span>
														)}
													</div>

													{item.subItems.length > 0 && (
														<span className="text-xl bg-gray-100 rounded-full">
															{isOpen ? (
																<RiArrowDropDownLine className="text-[var(--color-primary)]" />
															) : (
																<RiArrowDropRightLine className="text-gray-600" />
															)}
														</span>
													)}
												</NavLink>

												{item.subItems.length > 0 && isOpen && (
													<ul>
														{item.subItems.map((subItem) => (
															<NavLink
																key={subItem.id}
																to={subItem.path}
																className={({ isActive }) =>
																	`block w-[200px] rounded-md group pl-4 py-2.5 p-2 cursor-pointer text-[13px] transition-all hover:bg-gray-100 hover:text-[var(--color-primary)] ${isActive ? "text-[var(--color-primary)] font-medium" : "text-[#646b72]"}`
																}
															>
																<span className="flex justify-start items-center gap-2">
																	<GoDotFill className="text-[10px]" />
																	{subItem.name}
																</span>
															</NavLink>
														))}
													</ul>
												)}
											</div>
										);
									})}
								</div>
							))}
						</div>
					</div>
				)}
			</div>

			<div className="flex justify-end items-center px-4 h-14 border-b border-[var(--ui-header-border,var(--ui-border))] bg-[var(--ui-header-bg,var(--ui-surface))] text-[var(--ui-text)]">
				<div className="flex gap-2.5 items-center">
					{/* Theme Mode Toggle (Light / Dark / System) */}
					<button
						type="button"
						onClick={() => {
							const nextMode =
								resolved.colorMode === 'light'
									? 'dark'
									: resolved.colorMode === 'dark'
										? 'system'
										: 'light';
							setOverrides({ colorMode: nextMode });
						}}
						className="relative p-1.5 text-[var(--ui-text-muted)] hover:text-[var(--primary-color)] hover:bg-[var(--ui-surface-muted)] rounded-full transition-colors cursor-pointer flex items-center justify-center"
						title={`Mode: ${resolved.colorMode} (${resolved.resolvedColorMode})`}
						aria-label="Toggle theme mode"
					>
						{resolved.colorMode === 'dark' ? (
							<FiMoon className="text-lg sm:text-xl text-[var(--primary-color)]" />
						) : resolved.colorMode === 'system' ? (
							<FiMonitor className="text-lg sm:text-xl text-[var(--primary-color)]" />
						) : (
							<FiSun className="text-lg sm:text-xl text-amber-500" />
						)}
					</button>

					<NavLink
						to="/chat"
						className="relative p-1.5 text-[var(--ui-text-muted)] hover:text-[var(--primary-color)] hover:bg-[var(--ui-surface-muted)] rounded-full transition-colors cursor-pointer flex items-center justify-center"
						title="Customer Messages"
						aria-label="Customer Messages"
					>
						<FaFacebookMessenger className="text-lg sm:text-xl" />
						{unreadChatCount > 0 && (
							<span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] font-bold rounded-full h-4 min-w-4 px-1.5 flex items-center justify-center shadow-md animate-pulse">
								{unreadChatCount > 9 ? "9+" : unreadChatCount}
							</span>
						)}
					</NavLink>

					<AdminNotificationDropdown />

					<NavLink
						to="/appearance"
						className="relative p-1.5 text-[var(--ui-text-muted)] hover:text-[var(--primary-color)] hover:bg-[var(--ui-surface-muted)] rounded-full transition-colors cursor-pointer flex items-center justify-center"
						title="Appearance Settings"
						aria-label="Appearance Settings"
					>
						<MdOutlinePalette className="text-lg sm:text-xl" />
					</NavLink>

					{/* The click-outside ref wraps the trigger too, so clicking the avatar closes the menu instead of reopening it. */}
					<div ref={dropdownRef} className="contents">
					<button
						type="button"
						className="hidden lg:flex items-center gap-2 cursor-pointer hover:bg-[var(--ui-surface-muted)] p-1.5 rounded-lg transition-colors relative"
						onClick={() => setShowUserDropdown(!showUserDropdown)}
						aria-label="User menu"
						aria-haspopup="menu"
						aria-expanded={showUserDropdown}
					>
						<img
							src={userAvatar}
							alt=""
							className="w-[34px] h-[34px] rounded-lg"
						/>
					</button>

					{showUserDropdown && (
						<div role="menu" aria-label="User" className="absolute top-14 right-2 bg-[var(--ui-surface)] shadow-xl rounded-xl border border-[var(--ui-border)] p-2 text-[var(--ui-text)]">
							<div className="flex items-center gap-1 bg-[var(--ui-surface-muted)] border-b border-[var(--ui-border)] p-2 rounded-md mb-2">
								<img
									src={userAvatar}
									alt="user"
									className="w-[45px] h-[45px] rounded-full border border-gray-200"
								/>
								<div>
									<p className="text-[15px] font-semibold text-[var(--ui-text)]">
										{userData?.name}
									</p>
									<p className="text-[12px] text-[var(--ui-text-muted)] capitalize">{userData?.role}</p>
								</div>
							</div>
							<MenuItem
								icon={<MdOutlinePalette className="text-lg text-[var(--primary-color)]" />}
								text="Appearance"
								onClick={() => {
									setShowUserDropdown(false);
									navigate("/appearance");
								}}
							/>
							<MenuItem
								icon={<MdStorefront className="text-lg text-[var(--primary-color)]" />}
								text="Frontend Appearance"
								onClick={() => {
									setShowUserDropdown(false);
									navigate("/frontend-appearance");
								}}
							/>
							<MenuItem
								icon={<RiLogoutCircleLine />}
								text="Logout"
								className="text-red-500 font-medium hover:bg-[#e68a2c]"
								onClick={handleLogout}
							/>
						</div>
					)}
					</div>
				</div>
			</div>
		</div>
	);
};

export default Header;
