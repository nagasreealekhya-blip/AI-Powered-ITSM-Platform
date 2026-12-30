/**
 * Service Catalog Page — browse services and submit service requests.
 */
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { FileText, Clock } from "lucide-react";

interface Service {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: string;
  fulfillmentGroup: string;
  costCenter: string | null;
  formSchema: any;
  requiresApproval: boolean;
  isActive: boolean;
  createdAt: string;
}

export function CatalogPage() {
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    api
      .get("/api/v1/catalog/services")
      .then((res: any) => setServices(res.data || res))
      .catch((err: any) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError("");
    setSubmitting(true);
    try {
      const formData: Record<string, unknown> = {};
      const form = e.target as HTMLFormElement;
      const formElements = Array.from(form.elements) as HTMLInputElement[];
      for (const el of formElements) {
        if (el.name && el.value) {
          formData[el.name] = el.value;
        }
      }

      await api.post("/api/v1/catalog/requests", {
        serviceId: selectedService!.id,
        formData,
      });

      setSelectedService(null);
      setSubmitting(false);
      navigate("/catalog");
    } catch (err: any) {
      setSubmitError(err.message || "Failed to submit service request");
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Service Catalog</h1>
          <p className="text-sm text-gray-500">
            Browse available services and submit requests
          </p>
        </div>
        <Button onClick={() => navigate("/dashboard")} variant="outline">
          <FileText className="mr-2 h-4 w-5" />
          Back to dashboard
        </Button>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      {/* Service grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {services.map((service) => (
          <Card
            key={service.id}
            className="hover:shadow-md transition-shadow cursor-pointer"
          >
            <CardHeader>
              <CardTitle className="text-base font-semibold">
                {service.name}
              </CardTitle>
              <p className="text-xs text-gray-500">{service.category}</p>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-gray-600">{service.description}</p>
              <div className="flex items-center justify-between">
                <span className="text-xs text-gray-400">
                  {service.fulfillmentGroup}
                </span>
                <Badge
                  variant={service.requiresApproval ? "warning" : "success"}
                  className="text-xs"
                >
                  {service.requiresApproval ? "Needs Approval" : "Auto-approve"}
                </Badge>
              </div>
              <Button
                onClick={() => setSelectedService(service)}
                className="w-full"
                disabled={!service.isActive}
              >
                {service.isActive ? "Request Service" : "Unavailable"}
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Request form modal (inline) */}
      {selectedService && (
        <Card className="max-w-lg mx-auto mt-8">
          <CardHeader>
            <CardTitle>Request: {selectedService.name}</CardTitle>
          </CardHeader>
          <CardContent>
            {submitError && <Alert variant="error">{submitError}</Alert>}
            <form onSubmit={handleSubmitRequest} className="space-y-4">
              {selectedService.formSchema.fields.map(
                (field: any, idx: number) => (
                  <div key={idx} className="space-y-1">
                    <label className="text-sm font-medium text-gray-700">
                      {field.label}
                    </label>
                    <input
                      name={field.name}
                      type={field.type === "select" ? "text" : field.type}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                      placeholder={
                        field.type === "select"
                          ? `Select ${field.label} (${field.options?.join(", ")})`
                          : field.label
                      }
                      required={field.required}
                    />
                  </div>
                ),
              )}
              <div className="flex justify-end gap-2 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSelectedService(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  <Clock className="mr-2 h-4 w-5" />
                  {submitting ? "Submitting..." : "Submit Request"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
