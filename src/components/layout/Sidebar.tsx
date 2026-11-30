import { useEffect, useMemo, useState } from "react";
import { RiArrowDropRightLine, RiArrowDropDownLine } from "react-icons/ri";
import { Link, useLocation, NavLink } from "react-router-dom";
import { GoDotFill } from "react-icons/go";
import { MdKeyboardDoubleArrowLeft, MdKeyboardDoubleArrowRight } from "react-icons/md";
import { useUnreadChatCount } from "../../hooks/useUnreadChatCount";
import { useAppearance } from "../../theme";
import { useAccess } from "../../hooks/usePermissions";
import { ADMIN_MENU as menu } from "../../config/admin-menu";
import { canAccessPath, filterNavigation } from "../../config/route-access";

const Sidebar = () => {
	const { resolved, setOverrides } = useAppearance();
	const isCollapsed = resolved.sidebarCollapse === 'collapsed';
	const [openSubMenu, setOpenSubMenu] = useState<number | null>(null);
	const location = useLocation();
	const { unreadChatCount } = useUnreadChatCount();
	const { loaded, can, superAdmin } = useAccess();

	// Only the pages this admin may open; nothing until access has loaded, so restricted
	// admins never see a flash of the full menu
	const visibleMenu = useMemo(
		() => (loaded ? filterNavigation(menu, (path) => canAccessPath(path, can, superAdmin)) : []),
		[loaded, can, superAdmin],
	);

	useEffect(() => {
		if (!isCollapsed) {
			visibleMenu.forEach((section) => {
				section.items.forEach((item) => {
					if (
						item.subItems.some((sub) => sub.path === location.pathname) ||
						item.path === location.pathname
					) {
						setOpenSubMenu(item.id);
					}
				});
			});
		} else {
			setOpenSubMenu(null);
		}
	}, [location.pathname, isCollapsed, visibleMenu]);

	const toggleSubMenu = (id: number) => {
		setOpenSubMenu(openSubMenu === id ? null : id);
	};

	const isAnySubmenuActive = visibleMenu.some(section =>
		section.items.some(menuItem =>
			menuItem.subItems.some(subItem => subItem.path === location.pathname)
		)
	);

	return (
		<>
			{/* Floating Double Arrow Collapse Button (styled after cash-boi-web) */}
			<button
				type="button"
				onClick={() =>
					setOverrides({
						sidebarCollapse: isCollapsed ? 'expanded' : 'collapsed',
					})
				}
				aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
				style={{ willChange: "left" }}
				className={`hidden lg:flex items-center justify-center fixed top-3.5 z-[51] bg-[var(--primary-color)] hover:bg-[var(--primary-color-hover)] text-white rounded-full p-1.5 shadow-md hover:scale-105 active:scale-95 focus:outline-none -translate-x-1/2 transition-[left,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer motion-reduce:transition-none ${
					isCollapsed ? "left-[68px]" : "left-[232px]"
				}`}
				title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
			>
				{isCollapsed ? (
					<MdKeyboardDoubleArrowRight size={16} />
				) : (
					<MdKeyboardDoubleArrowLeft size={16} />
				)}
			</button>

			<aside
				className={`hidden lg:block min-h-screen border-r transition-all ease-in-out duration-300 z-30 select-none shadow-xs border-[var(--ui-sidebar-border,var(--ui-border))] bg-[var(--ui-sidebar-bg,var(--ui-surface))] text-[var(--ui-sidebar-text,var(--ui-text))] ${
					isCollapsed ? "w-[68px]" : "w-[232px]"
				}`}
			>
				<div
					className={`fixed top-0 left-0 h-14 z-20 flex items-center border-b px-2 transition-all ease-in-out duration-300 border-[var(--ui-sidebar-border,var(--ui-border))] bg-[var(--ui-sidebar-bg,var(--ui-surface))] ${
						isCollapsed ? "w-[68px] justify-center" : "w-[232px] justify-start px-3"
					}`}
				>
					<Link to={"/"} className="flex items-center justify-center w-full overflow-hidden">
						{isCollapsed ? (
							<img
								src="/images/Admin-logo.png"
								alt="Admin logo"
								className="h-7 w-7 object-contain"
							/>
						) : (
							<img
								src="/images/Admin-logo.png"
								alt="Admin logo"
								className="w-full h-10 object-contain"
							/>
						)}
					</Link>
				</div>

				<div
					className={`p-1.5 pb-20 fixed top-14 left-0 h-[calc(100vh-56px)] overflow-y-scroll custom-scrollbar transition-all ease-in-out duration-300 ${
						isCollapsed ? "w-[68px]" : "w-[232px]"
					} pr-1`}
				>
				{visibleMenu.map((section) => (
					<div key={section.sectionName} className="mb-1.5">
						{isCollapsed ? (
							<div className="h-px w-8 mx-auto my-2 bg-[var(--ui-sidebar-border,var(--ui-border))]/60" />
						) : (
							<p className="text-[10px] uppercase tracking-wider text-[var(--ui-sidebar-text-muted,var(--ui-text-muted))] font-bold mb-1 px-2.5 pt-0.5">
								{section.sectionName}
							</p>
						)}

						{section.items.map((item) => {
							const isParentActive = item.subItems.some(
								(subItem) => subItem.path === location.pathname
							);
							const isItemActive = item.path === location.pathname;
							const isOpen = openSubMenu === item.id;

							const shouldShowActive = item.subItems.length > 0
								? (isOpen || isParentActive)
								: (isItemActive && !isAnySubmenuActive);

							return (
								<div key={item.id} className="relative group">
									<NavLink
										to={item.subItems.length > 0 && !isCollapsed ? "#" : item.path}
										title={isCollapsed ? item.name : undefined}
										className={`flex items-center cursor-pointer rounded-lg transition-colors mb-0.5 ${
											isCollapsed
												? "justify-center w-10 h-10 mx-auto p-0"
												: "justify-between px-2.5 py-1.5 w-full"
										} ${
											shouldShowActive
												? "bg-[var(--ui-sidebar-active-bg,var(--primary-color-light))] text-[var(--ui-sidebar-active-text,var(--primary-color))] font-semibold shadow-2xs"
												: "text-[var(--ui-sidebar-text-muted,var(--ui-text-muted))] hover:bg-[var(--ui-sidebar-active-bg,var(--ui-surface-muted))] hover:text-[var(--ui-sidebar-text,var(--ui-text))]"
										}`}
										onClick={() => {
											if (isCollapsed) {
												setOverrides({ sidebarCollapse: 'expanded' });
												if (item.subItems.length > 0) {
													setOpenSubMenu(item.id);
												}
											} else if (item.subItems.length > 0) {
												toggleSubMenu(item.id);
											}
										}}
									>
										<div className="flex items-center gap-2 min-w-0">
											<span className="text-[17px] shrink-0">
												{item.icon}
											</span>
											{!isCollapsed && (
												<span className="text-[12.5px] font-medium truncate">
													{item.name}
												</span>
											)}
										</div>

										{!isCollapsed && item.name === "Chat" && unreadChatCount > 0 && (
											<span className="bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full shadow-xs animate-pulse">
												{unreadChatCount > 9 ? "9+" : unreadChatCount}
											</span>
										)}

										{!isCollapsed && item.subItems.length > 0 && (
											<span className="text-lg opacity-70">
												{isOpen ? (
													<RiArrowDropDownLine className="text-[var(--primary-color)]" />
												) : (
													<RiArrowDropRightLine />
												)}
											</span>
										)}
									</NavLink>

									{/* Submenu for Expanded View */}
									{!isCollapsed && item.subItems.length > 0 && isOpen && (
										<ul className="pl-5 pr-1 py-0.5 space-y-0.5 border-l border-[var(--ui-border)]/60 ml-3.5 mb-0.5">
											{item.subItems.map((subItem) => (
												<li key={subItem.id}>
													<NavLink
														to={subItem.path}
														className={({ isActive }) =>
															`block rounded-md px-2 py-1 text-[11.5px] transition-colors ${
																isActive
																	? "text-[var(--primary-color)] font-semibold bg-[var(--primary-color-light)]"
																	: "text-[var(--ui-sidebar-text-muted,var(--ui-text-muted))] hover:text-[var(--ui-sidebar-text,var(--ui-text))] hover:bg-[var(--ui-surface-muted)]"
															}`
														}
													>
														<span className="flex items-center gap-1.5">
															<GoDotFill className="text-[7px] opacity-70" />
															<span className="truncate">{subItem.name}</span>
														</span>
													</NavLink>
												</li>
											))}
										</ul>
									)}
								</div>
							);
						})}
					</div>
				))}
			</div>
		</aside>
	</>
	);
};

export default Sidebar;
