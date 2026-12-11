import { useState } from "react";
import PageBreadcrumb from "../../components/common/PageBreadCrumb";
import ComponentCard from "../../components/common/ComponentCard";
import PageMeta from "../../components/common/PageMeta";
import TableInformasi from "../../components/tables/KenalanYuk/TableInformasi";
import Button from "../../components/ui/button/Button";
import { useModal } from "../../hooks/useModal";
import AddContent from "../../components/modals/AddContent";


export default function BasicTables() {
    const { isOpen, openModal, closeModal } = useModal();
    
    const [editData, setEditData] = useState<any>(null);
    const [refreshKey, setRefreshKey] = useState(0);

    const handleAdd = () => { setEditData(null); openModal(); };
    const handleEdit = (item) => { setEditData(item); openModal(); };
    const handleSave = () => {
        setRefreshKey((k) => k + 1);
        closeModal();
    };
    // const handleOpenModal = () => setIsModalOpen(true);
    // const handleCloseModal = () => setIsModalOpen(false);
  return (
    <>
      <PageMeta
        title=" Dashboard | Mediasik3 Admin Dashboard Template"
        description="This is Dashboard page for Mediasik3 Admin Dashboard Template"
      />
      <PageBreadcrumb pageTitle="Kenalan Yuk" />
      <div className="space-y-6">
        <ComponentCard  title="Infomasi untuk Kenalan Yuk">
            <Button variant="primary" size="sm" className="mb-4"  onClick={handleAdd}>
                Tambah Informasi
            </Button>
          <TableInformasi refreshKey={refreshKey} onEdit={handleEdit} />
          <AddContent isOpen={isOpen} onClose={closeModal} onSave={handleSave} editData={editData} />
        </ComponentCard>
      </div>
    </>
  );
}
