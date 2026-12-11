import { useEffect, useState } from "react";
import PageBreadcrumb from "../../components/common/PageBreadCrumb";
import ComponentCard from "../../components/common/ComponentCard";
import PageMeta from "../../components/common/PageMeta";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "../../components/ui/table";
import Badge from "../../components/ui/badge/Badge";
import { Modal } from "../../components/ui/modal";
import { useModal } from "../../hooks/useModal";
import Button from "../../components/ui/button/Button";
import Input from "../../components/form/input/InputField";
import Label from "../../components/form/Label";
import TextArea from "../../components/form/input/TextArea";
import {
  getAllProducts,
  createProduct,
  updateProduct,
  type AdminProduct,
} from "../../api/marketplaceApi";

const formatRupiah = (value: number) => `Rp ${value.toLocaleString("id-ID")}`;

const parseSpecs = (text: string) =>
  text
    .split("\n")
    .map((line) => line.split(":").map((part) => part.trim()))
    .filter(([label, value]) => label && value)
    .map(([label, value]) => ({ label, value }));

const specsToText = (specs: AdminProduct["comparisonSpecs"]) =>
  (specs || []).map((s) => `${s.label}: ${s.value}`).join("\n");

export default function ProductManagement() {
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selected, setSelected] = useState<AdminProduct | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [image, setImage] = useState("");
  const [recommendedFor, setRecommendedFor] = useState("");
  const [specsText, setSpecsText] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const { isOpen, openModal, closeModal } = useModal();

  const fetchProducts = async () => {
    setIsLoading(true);
    try {
      setProducts(await getAllProducts());
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const handleAdd = () => {
    setSelected(null);
    setName("");
    setDescription("");
    setPrice("");
    setImage("");
    setRecommendedFor("");
    setSpecsText("");
    openModal();
  };

  const handleEdit = (product: AdminProduct) => {
    setSelected(product);
    setName(product.name);
    setDescription(product.description || "");
    setPrice(String(product.price));
    setImage(product.image || "");
    setRecommendedFor((product.recommendedFor || []).join(", "));
    setSpecsText(specsToText(product.comparisonSpecs));
    openModal();
  };

  const handleSave = async () => {
    if (!name || !price) return;
    setIsSaving(true);
    try {
      const payload = {
        name,
        description,
        price: Number(price),
        image,
        recommendedFor: recommendedFor
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        comparisonSpecs: parseSpecs(specsText),
      };
      if (selected) {
        await updateProduct(selected.id, payload);
      } else {
        await createProduct(payload);
      }
      closeModal();
      await fetchProducts();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <PageMeta title="Produk APD | MEDIASIK3 Admin" description="Kelola katalog produk APD marketplace" />
      <PageBreadcrumb pageTitle="Produk APD" />

      <ComponentCard title="Katalog Produk" desc="Kelola produk APD yang tersedia di marketplace pekerja">
        <Button size="sm" className="mb-4" onClick={handleAdd}>
          Tambah Produk
        </Button>

        <div className="overflow-hidden rounded-xl border border-gray-200 dark:border-white/[0.05]">
          <div className="max-w-full overflow-x-auto">
            <Table>
              <TableHeader className="border-b border-gray-100 dark:border-white/[0.05]">
                <TableRow>
                  <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                    Produk
                  </TableCell>
                  <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                    Harga
                  </TableCell>
                  <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                    Direkomendasikan Untuk
                  </TableCell>
                  <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                    Aksi
                  </TableCell>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-gray-100 dark:divide-white/[0.05]">
                {!isLoading && products.length === 0 && (
                  <TableRow>
                    <TableCell className="px-5 py-6 text-center text-sm text-gray-500 dark:text-gray-400">
                      Belum ada produk.
                    </TableCell>
                  </TableRow>
                )}
                {products.map((product) => (
                  <TableRow key={product.id}>
                    <TableCell className="px-5 py-4 text-start">
                      <div className="flex items-center gap-3">
                        {product.image && (
                          <img src={product.image} alt={product.name} className="h-10 w-10 rounded-lg object-cover" />
                        )}
                        <span className="text-sm font-medium text-gray-800 dark:text-white/90">{product.name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="px-5 py-4 text-start text-sm text-gray-700 dark:text-gray-300">
                      {formatRupiah(product.price)}
                    </TableCell>
                    <TableCell className="px-5 py-4 text-start">
                      <div className="flex flex-wrap gap-1">
                        {(product.recommendedFor || []).map((tag) => (
                          <Badge key={tag} size="sm" color="primary">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className="px-5 py-4 text-start">
                      <Button size="sm" variant="outline" onClick={() => handleEdit(product)}>
                        Edit
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      </ComponentCard>

      <Modal isOpen={isOpen} onClose={closeModal} className="max-w-[600px] m-4">
        <div className="relative w-full p-4 overflow-y-auto bg-white no-scrollbar rounded-3xl dark:bg-gray-900 lg:p-8">
          <h4 className="mb-6 text-xl font-semibold text-gray-800 dark:text-white/90">
            {selected ? "Edit Produk" : "Tambah Produk"}
          </h4>
          <div className="space-y-5 max-h-[60vh] overflow-y-auto pr-1">
            <div>
              <Label>Nama Produk</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama produk APD" />
            </div>
            <div>
              <Label>Harga (Rp)</Label>
              <Input type="number" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="150000" />
            </div>
            <div>
              <Label>URL Gambar</Label>
              <Input value={image} onChange={(e) => setImage(e.target.value)} placeholder="https://..." />
            </div>
            <div>
              <Label>Deskripsi</Label>
              <TextArea value={description} onChange={(value) => setDescription(value)} rows={3} placeholder="Deskripsi produk" />
            </div>
            <div>
              <Label>Direkomendasikan Untuk (pisahkan dengan koma)</Label>
              <Input value={recommendedFor} onChange={(e) => setRecommendedFor(e.target.value)} placeholder="Welder, HSE" />
            </div>
            <div>
              <Label>Spesifikasi Perbandingan (satu baris per item, format Label: Nilai)</Label>
              <TextArea value={specsText} onChange={(value) => setSpecsText(value)} rows={4} placeholder={"Material: ABS\nBerat: 400gr"} />
            </div>
          </div>
          <div className="flex items-center gap-3 mt-6 justify-end">
            <Button size="sm" variant="outline" onClick={closeModal}>
              Batal
            </Button>
            <Button size="sm" onClick={handleSave} disabled={isSaving}>
              {isSaving ? "Menyimpan..." : "Simpan"}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
