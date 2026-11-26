import { useState, useEffect, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import productService from "../../services/productService";
import {
  Package,
  Plus,
  Search,
  Eye,
  Edit2,
  Trash2,
  Barcode,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import Select from "../../components/ui/Select";
import Badge from "../../components/ui/Badge";
import Modal from "../../components/ui/Modal";
import Card from "../../components/ui/Card";
import LoadingSpinner from "../../components/ui/LoadingSpinner";
import EmptyState from "../../components/ui/EmptyState";
import toast from "react-hot-toast";

const CATEGORY_OPTIONS = [
  { value: "packaged_food", label: "Packaged Food" },
  { value: "cosmetics_personal_care", label: "Cosmetics & Personal Care" },
  { value: "household_cleaning", label: "Household Cleaning" },
  { value: "consumer_electronics", label: "Consumer Electronics" },
  { value: "other", label: "Other Commodities" },
];

export const ProductList = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
  });
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(
    () => searchParams.get("action") === "new"
  );
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [currentProduct, setCurrentProduct] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    productName: "",
    brand: "",
    category: "packaged_food",
    description: "",
    barcode: "",
  });

  const fetchProducts = useCallback(async (page = 1) => {
    setIsLoading(true);
    try {
      const params = {
        page,
        limit: 10,
      };
      if (searchTerm.trim()) params.search = searchTerm.trim();
      if (selectedCategory) params.category = selectedCategory;

      const data = await productService.getProducts(params);
      if (data.success) {
        setProducts(data.products || []);
        setPagination(
          data.pagination || { total: 0, page: 1, limit: 10, totalPages: 1 }
        );
      }
    } catch (err) {
      toast.error(err.message || "Failed to load products");
    } finally {
      setIsLoading(false);
    }
  }, [searchTerm, selectedCategory]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setIsLoading(true);
      try {
        const params = { page: 1, limit: 10 };
        if (searchTerm.trim()) params.search = searchTerm.trim();
        if (selectedCategory) params.category = selectedCategory;

        const data = await productService.getProducts(params);
        if (active && data.success) {
          setProducts(data.products || []);
          setPagination(
            data.pagination || { total: 0, page: 1, limit: 10, totalPages: 1 }
          );
        }
      } catch (err) {
        if (active) toast.error(err.message || "Failed to load products");
      } finally {
        if (active) setIsLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [searchTerm, selectedCategory]);

  const handleFormChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleOpenAddModal = () => {
    setFormData({
      productName: "",
      brand: "",
      category: "packaged_food",
      description: "",
      barcode: "",
    });
    setIsAddModalOpen(true);
  };

  const handleCloseAddModal = () => {
    setIsAddModalOpen(false);
    if (searchParams.get("action") === "new") {
      searchParams.delete("action");
      setSearchParams(searchParams, { replace: true });
    }
  };

  const handleCreateProduct = async (e) => {
    e.preventDefault();
    if (!formData.productName.trim() || !formData.category) {
      toast.error("Product name and category are required.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await productService.createProduct(formData);
      if (res.success) {
        toast.success("Product registered successfully!");
        handleCloseAddModal();
        fetchProducts(1);
      }
    } catch (err) {
      toast.error(err.message || "Failed to register product");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenEditModal = (product, e) => {
    e.stopPropagation();
    setCurrentProduct(product);
    setFormData({
      productName: product.productName || "",
      brand: product.brand || "",
      category: product.category || "packaged_food",
      description: product.description || "",
      barcode: product.barcode || "",
    });
    setIsEditModalOpen(true);
  };

  const handleUpdateProduct = async (e) => {
    e.preventDefault();
    if (!currentProduct) return;

    setIsSubmitting(true);
    try {
      const res = await productService.updateProduct(currentProduct._id, formData);
      if (res.success) {
        toast.success("Product updated successfully!");
        setIsEditModalOpen(false);
        fetchProducts(pagination.page);
      }
    } catch (err) {
      toast.error(err.message || "Failed to update product");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenDeleteModal = (product, e) => {
    e.stopPropagation();
    setCurrentProduct(product);
    setIsDeleteModalOpen(true);
  };

  const handleDeleteProduct = async () => {
    if (!currentProduct) return;
    setIsSubmitting(true);
    try {
      const res = await productService.deleteProduct(currentProduct._id);
      if (res.success) {
        toast.success("Product deleted successfully!");
        setIsDeleteModalOpen(false);
        fetchProducts(pagination.page);
      }
    } catch (err) {
      toast.error(err.message || "Failed to delete product");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header and Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Products Catalog
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Register and manage packaged goods subject to Legal Metrology compliance
          </p>
        </div>
        <Button
          variant="primary"
          icon={Plus}
          onClick={handleOpenAddModal}
          className="shrink-0"
        >
          Add Product
        </Button>
      </div>

      {/* Filter and Search Bar */}
      <Card className="p-4 sm:p-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <Input
              placeholder="Search by product name or brand..."
              icon={Search}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div>
            <Select
              placeholder="All Categories"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              options={[{ value: "", label: "All Categories" }, ...CATEGORY_OPTIONS]}
            />
          </div>
        </div>
      </Card>

      {/* Table Section */}
      <Card className="p-0 overflow-hidden">
        {isLoading ? (
          <div className="py-20 flex justify-center">
            <LoadingSpinner message="Fetching product records..." />
          </div>
        ) : products.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Package}
              title="No products found"
              description={
                searchTerm || selectedCategory
                  ? "Try adjusting your search criteria or category filter."
                  : "Start by registering your first packaged product into the system."
              }
              actionLabel="Add Product"
              onAction={handleOpenAddModal}
            />
          </div>
        ) : (
          <div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-6">Product & Brand</th>
                    <th className="py-3 px-6">Category</th>
                    <th className="py-3 px-6">Barcode</th>
                    <th className="py-3 px-6">Status</th>
                    <th className="py-3 px-6">Created</th>
                    <th className="py-3 px-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.map((product) => (
                    <tr
                      key={product._id}
                      onClick={() => navigate(`/products/${product._id}`)}
                      className="hover:bg-slate-50/70 transition-colors cursor-pointer group"
                    >
                      <td className="py-4 px-6">
                        <div className="font-semibold text-slate-900 group-hover:text-indigo-600 transition-colors">
                          {product.productName}
                        </div>
                        {product.brand && (
                          <div className="text-xs text-slate-500 mt-0.5">
                            {product.brand}
                          </div>
                        )}
                      </td>
                      <td className="py-4 px-6">
                        <Badge variant={product.category}>
                          {product.category?.replace(/_/g, " ")}
                        </Badge>
                      </td>
                      <td className="py-4 px-6">
                        {product.barcode ? (
                          <span className="inline-flex items-center gap-1 font-mono text-xs text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                            <Barcode className="w-3.5 h-3.5 text-slate-400" />
                            {product.barcode}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-4 px-6">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                            product.status === "active"
                              ? "text-emerald-600"
                              : "text-slate-500"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              product.status === "active"
                                ? "bg-emerald-500"
                                : "bg-slate-400"
                            }`}
                          />
                          {product.status || "active"}
                        </span>
                      </td>
                      <td className="py-4 px-6 text-xs text-slate-500">
                        {new Date(product.createdAt).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>
                      <td className="py-4 px-6 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            title="View Details"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/products/${product._id}`);
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            title="Edit Product"
                            onClick={(e) => handleOpenEditModal(product, e)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            title="Delete Product"
                            onClick={(e) => handleOpenDeleteModal(product, e)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            {pagination.totalPages > 1 && (
              <div className="flex items-center justify-between px-6 py-4 border-t border-slate-100 bg-slate-50/50">
                <span className="text-xs text-slate-500">
                  Showing page <span className="font-semibold text-slate-700">{pagination.page}</span> of{" "}
                  <span className="font-semibold text-slate-700">{pagination.totalPages}</span> ({pagination.total} products)
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="white"
                    size="sm"
                    disabled={pagination.page <= 1}
                    onClick={() => fetchProducts(pagination.page - 1)}
                    icon={ChevronLeft}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="white"
                    size="sm"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => fetchProducts(pagination.page + 1)}
                  >
                    Next <ChevronRight className="w-3.5 h-3.5 ml-1" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </Card>

      {/* Add Product Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={handleCloseAddModal}
        title="Add New Product"
        description="Enter the basic commodity information and classification"
      >
        <form onSubmit={handleCreateProduct} className="space-y-4">
          <Input
            label="Product Name"
            name="productName"
            required
            placeholder="e.g. Premium Basmati Rice 5kg"
            value={formData.productName}
            onChange={handleFormChange}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Brand / Manufacturer"
              name="brand"
              placeholder="e.g. Royal Grains"
              value={formData.brand}
              onChange={handleFormChange}
            />
            <Select
              label="Commodity Category"
              name="category"
              required
              options={CATEGORY_OPTIONS}
              value={formData.category}
              onChange={handleFormChange}
            />
          </div>

          <Input
            label="Barcode / EAN (Optional)"
            name="barcode"
            placeholder="e.g. 8901030382894"
            icon={Barcode}
            value={formData.barcode}
            onChange={handleFormChange}
          />

          <div>
            <label className="block text-xs font-semibold text-slate-700 tracking-wide mb-1.5">
              Description / Notes (Optional)
            </label>
            <textarea
              name="description"
              rows={3}
              placeholder="Add any specific variant details, packaging materials, or package type..."
              className="block w-full rounded-lg border border-slate-300 text-sm py-2.5 px-3.5 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
              value={formData.description}
              onChange={handleFormChange}
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <Button
              variant="outline"
              onClick={handleCloseAddModal}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={isSubmitting}
            >
              Register Product
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Product Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title="Edit Product"
        description="Update commodity details and category classifications"
      >
        <form onSubmit={handleUpdateProduct} className="space-y-4">
          <Input
            label="Product Name"
            name="productName"
            required
            value={formData.productName}
            onChange={handleFormChange}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Brand"
              name="brand"
              value={formData.brand}
              onChange={handleFormChange}
            />
            <Select
              label="Commodity Category"
              name="category"
              required
              options={CATEGORY_OPTIONS}
              value={formData.category}
              onChange={handleFormChange}
            />
          </div>

          <Input
            label="Barcode / EAN"
            name="barcode"
            icon={Barcode}
            value={formData.barcode}
            onChange={handleFormChange}
          />

          <div>
            <label className="block text-xs font-semibold text-slate-700 tracking-wide mb-1.5">
              Description
            </label>
            <textarea
              name="description"
              rows={3}
              className="block w-full rounded-lg border border-slate-300 text-sm py-2.5 px-3.5 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
              value={formData.description}
              onChange={handleFormChange}
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <Button
              variant="outline"
              onClick={() => setIsEditModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={isSubmitting}
            >
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title="Delete Product"
        description="Are you sure you want to permanently remove this product from your catalog?"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            This action cannot be undone. Product:{" "}
            <span className="font-semibold text-slate-900">
              {currentProduct?.productName}
            </span>
          </p>
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <Button
              variant="outline"
              onClick={() => setIsDeleteModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              isLoading={isSubmitting}
              onClick={handleDeleteProduct}
            >
              Delete Product
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default ProductList;
