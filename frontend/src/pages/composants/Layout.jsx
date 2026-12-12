import TopBar from "./Topbar.jsx";
import Sidebar from "./Sidebar.jsx";

function Layout({ children, TopBarComponent = TopBar, SideBarComponent = Sidebar }) {
  return (
    <div className="flex h-screen w-screen overflow-hidden bg-gray-100">
      <SideBarComponent />

      <div className="flex flex-1 flex-col h-full overflow-hidden">
        <TopBarComponent />

        <main className="flex-1 px-4 py-2 overflow-y-auto w-full h-full bg-white flex flex-col items-center mt-3 ml-3 mb-3 rounded-2xl">
          {children}
        </main>
      </div>
    </div>
  );
}

export default Layout;