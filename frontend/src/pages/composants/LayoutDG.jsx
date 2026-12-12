import Layout from "./Layout.jsx";
import TopBar from "./Topbar.jsx";
import Sidebar from "./Sidebar.jsx";

function LayoutDG({ children }) {
  return (
    <Layout TopBarComponent={TopBar} SideBarComponent={Sidebar}>
      {children}
    </Layout>
  );
}

export default LayoutDG;